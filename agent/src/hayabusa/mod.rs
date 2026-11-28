mod parser;

use std::process::Stdio;

use anyhow::{ensure, Context, Result};
use tokio::{
    io::{AsyncBufReadExt, BufReader},
    sync::mpsc,
};
use tokio_tungstenite::tungstenite::Message;

use crate::{config::Assessment, scanner::command, send};

pub async fn assess(profile: &Assessment, scan: &str, tx: &mpsc::Sender<Message>) -> Result<()> {
    let work = tempfile::tempdir()?;
    let output = work.path().join("results.jsonl");
    let input = if profile.evidence.is_dir() {
        "--directory"
    } else {
        "--file"
    };
    let status = command(&profile.binary)
        .current_dir(profile.binary.parent().expect("absolute binary path"))
        .args([
            "dfir-timeline",
            "--no-wizard",
            "--quiet-errors",
            "--iso-8601",
            "--output-type",
            "jsonl",
            input,
        ])
        .arg(&profile.evidence)
        .arg("--rules")
        .arg(&profile.rules)
        .arg("--output")
        .arg(&output)
        .stdout(Stdio::null())
        .status()
        .await
        .context("Run local Hayabusa")?;
    ensure!(status.success(), "Hayabusa reported an error");
    let file = match tokio::fs::File::open(output).await {
        Ok(file) => file,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(()),
        Err(error) => return Err(error.into()),
    };
    let mut lines = BufReader::new(file).lines();
    while let Some(line) = lines.next_line().await? {
        if let Some(finding) = parser::parse_jsonl_line(scan, &line) {
            send(tx, finding).await?;
        }
    }
    Ok(())
}
