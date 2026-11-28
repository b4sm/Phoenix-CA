use std::{collections::HashMap, process::Stdio};

use anyhow::{ensure, Context, Result};
use serde::Deserialize;
use tokio::{
    io::{AsyncBufReadExt, BufReader},
    sync::mpsc,
};
use tokio_tungstenite::tungstenite::Message;

use crate::{config::Assessment, proto::DetectionMsg, scanner::command, send};

#[derive(Deserialize)]
struct Match {
    path: String,
    rules: Vec<Rule>,
}

#[derive(Deserialize)]
struct Rule {
    identifier: String,
}

pub async fn assess(profile: &Assessment, scan: &str, tx: &mpsc::Sender<Message>) -> Result<()> {
    let mut child = command(&profile.binary)
        .args(["scan", "--output-format", "ndjson", "--"])
        .arg(&profile.rules)
        .arg(&profile.evidence)
        .stdout(Stdio::piped())
        .spawn()
        .context("Start local YARA-X")?;
    let mut lines = BufReader::new(child.stdout.take().expect("piped stdout")).lines();
    while let Some(line) = lines.next_line().await? {
        let result: Match = serde_json::from_str(&line).context("Invalid YARA-X NDJSON")?;
        for rule in result.rules {
            let path: String = result.path.chars().take(2048).collect();
            let context = HashMap::from([
                ("rule".into(), rule.identifier.clone().into()),
                ("path".into(), path.clone().into()),
            ]);
            send(
                tx,
                DetectionMsg::new(
                    scan,
                    "yara",
                    "medium",
                    format!("YARA-X: {} matched {}", rule.identifier, path),
                    Some(context),
                ),
            )
            .await?;
        }
    }
    ensure!(child.wait().await?.success(), "YARA-X reported an error");
    Ok(())
}
