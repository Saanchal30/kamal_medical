import { spawn } from "node:child_process";

const isWindows = process.platform === "win32";

const services = [
  { name: "server", args: ["--prefix", "server", "run", "dev"] },
  { name: "client", args: ["--prefix", "client", "run", "dev"] },
];

const children = [];
let exiting = false;

function prefixStream(stream, label, target) {
  let buffer = "";
  stream.on("data", (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      target.write(`[${label}] ${line}\n`);
    }
  });
  stream.on("end", () => {
    if (buffer.length > 0) {
      target.write(`[${label}] ${buffer}\n`);
    }
  });
}

function shutdown(exitCode = 0) {
  if (exiting) return;
  exiting = true;
  for (const child of children) {
    if (!child.killed && child.pid) {
      if (isWindows) {
        spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
          stdio: "ignore",
        });
      } else {
        child.kill("SIGTERM");
      }
    }
  }
  setTimeout(() => process.exit(exitCode), 250);
}

for (const svc of services) {
  const child = isWindows
    ? spawn("cmd.exe", ["/d", "/s", "/c", "npm", ...svc.args], {
        stdio: ["ignore", "pipe", "pipe"],
      })
    : spawn("npm", svc.args, {
        stdio: ["ignore", "pipe", "pipe"],
      });
  children.push(child);

  prefixStream(child.stdout, svc.name, process.stdout);
  prefixStream(child.stderr, svc.name, process.stderr);

  child.on("exit", (code) => {
    if (!exiting) {
      console.error(`[${svc.name}] exited with code ${code ?? 1}`);
      shutdown(code ?? 1);
    }
  });
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));
