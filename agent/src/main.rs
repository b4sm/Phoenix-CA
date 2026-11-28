mod config;
mod hayabusa;
mod proto;
mod scanner;

use std::{path::PathBuf, time::Duration};

use anyhow::{ensure, Context, Result};
use futures_util::{SinkExt, StreamExt};
use serde::Serialize;
use serde_json::json;
use tokio::sync::mpsc;
use tokio_tungstenite::{
    connect_async,
    tungstenite::{client::IntoClientRequest, http::HeaderValue, Message},
};

use config::AgentConfig;

#[tokio::main]
async fn main() -> Result<()> {
    tracing_subscriber::fmt().with_target(false).init();
    let mut args = std::env::args_os().skip(1);
    let path = args
        .next()
        .map(PathBuf::from)
        .unwrap_or_else(|| "agent.toml".into());
    ensure!(args.next().is_none(), "Usage: phoenix-agent [agent.toml]");
    let config = AgentConfig::load(&path)?;
    let shutdown = tokio::signal::ctrl_c();
    tokio::pin!(shutdown);
    loop {
        tokio::select! {
            result = session(&config) => {
                if let Err(error) = result { tracing::warn!("Reporting session ended: {error}"); }
            }
            result = &mut shutdown => return Ok(result?),
        }
        tokio::select! {
            _ = tokio::time::sleep(Duration::from_secs(10)) => {}
            result = &mut shutdown => return Ok(result?),
        }
    }
}

async fn session(config: &AgentConfig) -> Result<()> {
    let mut request = config.ws_url().as_str().into_client_request()?;
    request.headers_mut().insert(
        "Authorization",
        HeaderValue::from_str(&format!("Bearer {}", config.enrollment_token))?,
    );
    let (socket, _) = tokio::time::timeout(Duration::from_secs(15), connect_async(request))
        .await
        .context("Connection timeout")??;
    let (mut writer, mut reader) = socket.split();
    let (tx, mut rx) = mpsc::channel::<Message>(64);
    let hostname = hostname::get()
        .map(|name| name.to_string_lossy().chars().take(255).collect::<String>())
        .unwrap_or_else(|_| "unknown".into());
    send(
        &tx,
        json!({"type":"register", "hostname":hostname, "os":std::env::consts::OS,
        "arch":std::env::consts::ARCH, "version":env!("CARGO_PKG_VERSION")}),
    )
    .await?;
    tracing::info!("Reporting as {}", config.agent_id);

    tokio::select! {
        result = async {
            while let Some(message) = rx.recv().await {
                tokio::time::timeout(Duration::from_secs(15), writer.send(message))
                    .await.context("Telemetry send timeout")??;
            }
            Ok(())
        } => result,
        result = async {
            while let Some(message) = reader.next().await {
                if matches!(message?, Message::Close(_)) { break; }
            }
            Ok(())
        } => result,
        result = async {
            let mut interval = tokio::time::interval(Duration::from_secs(30));
            loop {
                interval.tick().await;
                send(&tx, json!({"type":"heartbeat"})).await?;
            }
        } => result,
        result = scanner::report_assessments(config, &tx) => result,
    }
}

async fn send(tx: &mpsc::Sender<Message>, value: impl Serialize) -> Result<()> {
    let text = serde_json::to_string(&value)?;
    ensure!(text.len() <= 65_536, "Telemetry message is too large");
    tx.send(Message::Text(text))
        .await
        .context("Telemetry session closed")
}
