mod yara;

use std::{future::pending, path::Path, process::Stdio, time::Duration};

use anyhow::Result;
use serde_json::json;
use tokio::{process::Command, sync::mpsc};
use tokio_tungstenite::tungstenite::Message;
use uuid::Uuid;

use crate::{config::AgentConfig, send};

pub fn command(binary: &Path) -> Command {
    let mut cmd = Command::new(binary);
    cmd.kill_on_drop(true)
        .stdin(Stdio::null())
        .stderr(Stdio::null());
    cmd
}

pub async fn report_assessments(cfg: &AgentConfig, tx: &mpsc::Sender<Message>) -> Result<()> {
    if cfg.yara.is_none() && cfg.hayabusa.is_none() {
        return pending().await;
    }
    loop {
        let scan = Uuid::new_v4().to_string();
        send(tx, json!({"type":"scan_started", "scan_id":scan})).await?;
        let result = tokio::time::timeout(Duration::from_secs(7200), async {
            let mut success = true;
            if let Some(profile) = &cfg.yara {
                if let Err(error) = yara::assess(profile, &scan, tx).await {
                    tracing::warn!("YARA-X assessment failed: {error}");
                    success = false;
                }
            }
            if let Some(profile) = &cfg.hayabusa {
                if let Err(error) = crate::hayabusa::assess(profile, &scan, tx).await {
                    tracing::warn!("Hayabusa assessment failed: {error}");
                    success = false;
                }
            }
            success
        })
        .await;
        let status = if result.unwrap_or(false) {
            "completed"
        } else {
            "failed"
        };
        send(
            tx,
            json!({"type":"scan_complete", "scan_id":scan, "status":status}),
        )
        .await?;
        match cfg.interval_minutes {
            Some(minutes) => tokio::time::sleep(Duration::from_secs(minutes * 60)).await,
            None => return pending().await,
        }
    }
}
