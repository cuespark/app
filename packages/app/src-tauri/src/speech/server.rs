//! whisper-server child process: spawn on a free localhost port, wait until healthy, and make
//! sure it never outlives the app (Windows Job Object with kill-on-close).

use std::fs::{self, File};
use std::io::{BufRead, BufReader};
use std::net::TcpListener;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::thread;
use std::time::{Duration, Instant};

use sysinfo::{ProcessRefreshKind, ProcessesToUpdate, System};

const HEALTH_TIMEOUT: Duration = Duration::from_secs(90);
const HEALTH_POLL: Duration = Duration::from_millis(250);
const SPAWN_ATTEMPTS: usize = 3;

pub struct ServerHandle {
    child: Child,
    port: u16,
    #[cfg(windows)]
    job: Option<job::JobObject>,
    pub model: PathBuf,
    pub threads: u32,
}

impl ServerHandle {
    pub fn base_url(&self) -> String {
        format!("http://127.0.0.1:{}", self.port)
    }

    pub fn has_exited(&mut self) -> bool {
        !matches!(self.child.try_wait(), Ok(None))
    }

    pub fn kill(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
        #[cfg(windows)]
        {
            self.job = None;
        }
    }
}

impl Drop for ServerHandle {
    fn drop(&mut self) {
        self.kill();
    }
}

fn free_port() -> Result<u16, String> {
    let listener = TcpListener::bind("127.0.0.1:0")
        .map_err(|error| format!("failed to find a free port: {error}"))?;
    listener
        .local_addr()
        .map(|addr| addr.port())
        .map_err(|error| format!("failed to find a free port: {error}"))
}

/// Kills whisper-server processes left behind by a crashed earlier session.
fn kill_stale(exe: &Path) {
    let mut system = System::new();
    system.refresh_processes_specifics(
        ProcessesToUpdate::All,
        true,
        ProcessRefreshKind::nothing().with_exe(sysinfo::UpdateKind::Always),
    );
    for process in system.processes().values() {
        if process.exe().is_some_and(|path| path == exe) {
            process.kill();
        }
    }
}

fn log_tail(log: &Path, lines: usize) -> String {
    let Ok(file) = File::open(log) else {
        return String::new();
    };
    let all: Vec<String> = BufReader::new(file).lines().map_while(Result::ok).collect();
    all[all.len().saturating_sub(lines)..].join("\n")
}

fn is_healthy(client: &reqwest::blocking::Client, port: u16) -> bool {
    client
        .get(format!("http://127.0.0.1:{port}/health"))
        .send()
        .map(|response| response.status().is_success())
        .unwrap_or(false)
}

pub fn spawn(exe: &Path, model: &Path, threads: u32, log: &Path) -> Result<ServerHandle, String> {
    kill_stale(exe);

    let mut last_error = String::from("whisper-server did not start");
    for _ in 0..SPAWN_ATTEMPTS {
        match spawn_once(exe, model, threads, log) {
            Ok(handle) => return Ok(handle),
            Err(error) => last_error = error,
        }
    }
    Err(last_error)
}

fn spawn_once(exe: &Path, model: &Path, threads: u32, log: &Path) -> Result<ServerHandle, String> {
    let port = free_port()?;
    let cwd = exe
        .parent()
        .ok_or_else(|| "failed to resolve speech runtime directory".to_string())?;

    if let Some(parent) = log.parent() {
        let _ = fs::create_dir_all(parent);
    }
    let log_file =
        File::create(log).map_err(|error| format!("failed to open server log: {error}"))?;
    let log_err = log_file
        .try_clone()
        .map_err(|error| format!("failed to open server log: {error}"))?;

    let mut command = Command::new(exe);
    command
        .current_dir(cwd)
        .arg("-m")
        .arg(model)
        .args(["--host", "127.0.0.1", "--port", &port.to_string()])
        .args(["-t", &threads.to_string()])
        .args(["-l", "auto", "-nt", "-sns"])
        .stdin(Stdio::null())
        .stdout(Stdio::from(log_file))
        .stderr(Stdio::from(log_err));

    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        command.creation_flags(CREATE_NO_WINDOW);
    }

    let child = command
        .spawn()
        .map_err(|error| format!("failed to start whisper-server: {error}"))?;

    let mut handle = ServerHandle {
        #[cfg(windows)]
        job: job::JobObject::adopt(&child),
        child,
        port,
        model: model.to_path_buf(),
        threads,
    };

    let client = reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(1))
        .build()
        .map_err(|error| format!("failed to create HTTP client: {error}"))?;

    let started = Instant::now();
    while started.elapsed() < HEALTH_TIMEOUT {
        if handle.has_exited() {
            let tail = log_tail(log, 20);
            return Err(if tail.is_empty() {
                "whisper-server stopped right after starting".to_string()
            } else {
                format!("whisper-server stopped right after starting:\n{tail}")
            });
        }
        if is_healthy(&client, port) {
            return Ok(handle);
        }
        thread::sleep(HEALTH_POLL);
    }

    handle.kill();
    Err("whisper-server did not become ready in time".to_string())
}

#[cfg(windows)]
mod job {
    use std::os::windows::io::AsRawHandle;
    use std::process::Child;

    use windows::Win32::Foundation::{CloseHandle, HANDLE};
    use windows::Win32::System::JobObjects::{
        AssignProcessToJobObject, CreateJobObjectW, JobObjectExtendedLimitInformation,
        SetInformationJobObject, JOBOBJECT_EXTENDED_LIMIT_INFORMATION,
        JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE,
    };

    /// Closing the job (on drop, or when the app process dies) kills every process in it.
    pub struct JobObject(HANDLE);

    // The handle is only used to close the job.
    unsafe impl Send for JobObject {}

    impl JobObject {
        pub fn adopt(child: &Child) -> Option<Self> {
            unsafe {
                let handle = CreateJobObjectW(None, windows::core::PCWSTR::null()).ok()?;
                let job = JobObject(handle);

                let mut info = JOBOBJECT_EXTENDED_LIMIT_INFORMATION::default();
                info.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
                SetInformationJobObject(
                    job.0,
                    JobObjectExtendedLimitInformation,
                    &info as *const _ as *const core::ffi::c_void,
                    std::mem::size_of::<JOBOBJECT_EXTENDED_LIMIT_INFORMATION>() as u32,
                )
                .ok()?;
                AssignProcessToJobObject(job.0, HANDLE(child.as_raw_handle())).ok()?;
                Some(job)
            }
        }
    }

    impl Drop for JobObject {
        fn drop(&mut self) {
            unsafe {
                let _ = CloseHandle(self.0);
            }
        }
    }
}
