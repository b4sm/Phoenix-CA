use std::path::{Path, PathBuf};

use anyhow::{ensure, Context, Result};
use serde::Deserialize;
use url::{Host, Url};
use uuid::Uuid;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct AgentConfig {
    pub platform_url: Url,
    pub agent_id: Uuid,
    pub enrollment_token: String,
    pub interval_minutes: Option<u64>,
    pub yara: Option<Assessment>,
    pub hayabusa: Option<Assessment>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Assessment {
    pub binary: PathBuf,
    pub rules: PathBuf,
    pub evidence: PathBuf,
}

impl AgentConfig {
    pub fn load(path: &Path) -> Result<Self> {
        let mut config: Self = toml::from_str(&std::fs::read_to_string(path)?)
            .map_err(|_| anyhow::anyhow!("Invalid TOML configuration; see agent.example.toml"))?;
        ensure!(
            valid_platform(&config.platform_url),
            "Expected a WSS origin or loopback WS origin"
        );
        let token = &config.enrollment_token;
        ensure!(
            token.len() == 64 && token.bytes().all(|b| b.is_ascii_hexdigit()),
            "Invalid enrollment token"
        );
        if let Some(minutes) = config.interval_minutes {
            ensure!(
                (1..=1440).contains(&minutes),
                "Expected interval_minutes between 1 and 1440"
            );
        }
        for profile in [&mut config.yara, &mut config.hayabusa]
            .into_iter()
            .flatten()
        {
            for path in [
                &mut profile.binary,
                &mut profile.rules,
                &mut profile.evidence,
            ] {
                ensure!(
                    path.is_absolute(),
                    "Evidence, tool, and rule paths must be absolute"
                );
                *path = path
                    .canonicalize()
                    .with_context(|| format!("Unavailable path {}", path.display()))?;
            }
            ensure!(
                profile.binary.is_file(),
                "Expected a scanner executable file"
            );
            #[cfg(windows)]
            ensure!(
                profile
                    .binary
                    .extension()
                    .and_then(|x| x.to_str())
                    .is_some_and(|x| x.eq_ignore_ascii_case("exe")),
                "Expected a scanner .exe file"
            );
            ensure!(
                profile.rules.is_file() || profile.rules.is_dir(),
                "Invalid rules path"
            );
            ensure!(
                profile.evidence.is_file() || profile.evidence.is_dir(),
                "Invalid evidence path"
            );
        }
        if let Some(profile) = &config.hayabusa {
            let evtx = profile
                .evidence
                .extension()
                .and_then(|x| x.to_str())
                .is_some_and(|x| x.eq_ignore_ascii_case("evtx"));
            ensure!(
                evtx || profile.evidence.is_dir(),
                "Hayabusa evidence must be an EVTX file or directory"
            );
        }
        Ok(config)
    }

    pub fn ws_url(&self) -> Url {
        let mut url = self.platform_url.clone();
        url.set_path(&format!("/ws/agent/{}", self.agent_id));
        url
    }
}

fn valid_platform(url: &Url) -> bool {
    let loopback = match url.host() {
        Some(Host::Domain("localhost")) => true,
        Some(Host::Ipv4(ip)) => ip.is_loopback(),
        Some(Host::Ipv6(ip)) => ip.is_loopback(),
        _ => false,
    };
    url.has_host()
        && url.username().is_empty()
        && url.password().is_none()
        && url.path() == "/"
        && url.query().is_none()
        && url.fragment().is_none()
        && (url.scheme() == "wss" || (url.scheme() == "ws" && loopback))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_credential_transport() {
        for (url, valid) in [
            ("wss://platform.example", true),
            ("ws://127.0.0.1:8000", true),
            ("ws://[::1]:8000", true),
            ("ws://platform.example", false),
            ("wss://platform.example/?token=x", false),
        ] {
            assert_eq!(valid_platform(&url.parse().unwrap()), valid);
        }
    }
}
