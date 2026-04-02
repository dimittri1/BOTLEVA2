import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { isIP } from "node:net";

function parseArgs(argv) {
  const options = new Map();

  for (let index = 2; index < argv.length; index += 1) {
    const current = argv[index];
    if (!current.startsWith("--")) {
      continue;
    }

    const key = current.slice(2);
    const value = argv[index + 1] && !argv[index + 1].startsWith("--") ? argv[++index] : "true";
    options.set(key, value);
  }

  return options;
}

function unique(items) {
  return [...new Set(items.filter(Boolean))];
}

function buildOpenSslConfig(hosts) {
  const dnsNames = [];
  const ipAddresses = [];

  for (const host of hosts) {
    const trimmed = String(host).trim();
    if (!trimmed) {
      continue;
    }

    if (isIP(trimmed)) {
      ipAddresses.push(trimmed);
      continue;
    }

    dnsNames.push(trimmed);
  }

  const altNames = [];
  dnsNames.forEach((value, index) => {
    altNames.push(`DNS.${index + 1} = ${value}`);
  });
  ipAddresses.forEach((value, index) => {
    altNames.push(`IP.${index + 1} = ${value}`);
  });

  return `
[req]
default_bits = 2048
prompt = no
default_md = sha256
distinguished_name = req_distinguished_name
req_extensions = v3_req
x509_extensions = v3_ca

[req_distinguished_name]
CN = BotLeva Proxy

[v3_ca]
basicConstraints = critical, CA:TRUE
keyUsage = critical, cRLSign, keyCertSign
subjectKeyIdentifier = hash
authorityKeyIdentifier = keyid:always,issuer

[v3_req]
basicConstraints = CA:FALSE
keyUsage = critical, digitalSignature, keyEncipherment
extendedKeyUsage = serverAuth
subjectAltName = @alt_names

[alt_names]
${altNames.join("\n")}
`.trimStart();
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    stdio: "pipe",
    encoding: "utf-8",
    ...options,
  });

  if (result.status !== 0) {
    throw new Error(result.stderr || result.stdout || `Command failed: ${command}`);
  }

  return result.stdout;
}

const args = parseArgs(process.argv);
const outputDir = args.get("output-dir");
const hostsArg = args.get("hosts");
const force = args.get("force") === "true";

if (!outputDir || !hostsArg) {
  console.error("Usage: node docker/generate-certs.mjs --output-dir <dir> --hosts <csv>");
  process.exit(1);
}

const resolvedOutputDir = path.resolve(outputDir);
const hosts = unique(
  String(hostsArg)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean),
);

if (!hosts.length) {
  console.error("No hosts provided for certificate generation.");
  process.exit(1);
}

fs.mkdirSync(resolvedOutputDir, { recursive: true });

const metadataPath = path.join(resolvedOutputDir, "metadata.json");
const configPath = path.join(resolvedOutputDir, "openssl.cnf");
const rootCertPath = path.join(resolvedOutputDir, "rootCA.crt");
const rootKeyPath = path.join(resolvedOutputDir, "rootCA.key");
const serverCertPath = path.join(resolvedOutputDir, "server.crt");
const serverKeyPath = path.join(resolvedOutputDir, "server.key");

const currentMetadata = fs.existsSync(metadataPath)
  ? JSON.parse(fs.readFileSync(metadataPath, "utf-8"))
  : null;

const expectedMetadata = {
  hosts,
};

const alreadyValid =
  !force &&
  currentMetadata &&
  JSON.stringify(currentMetadata.hosts) === JSON.stringify(expectedMetadata.hosts) &&
  fs.existsSync(rootCertPath) &&
  fs.existsSync(rootKeyPath) &&
  fs.existsSync(serverCertPath) &&
  fs.existsSync(serverKeyPath);

if (alreadyValid) {
  console.log(`Certificates already valid in ${resolvedOutputDir}`);
  process.exit(0);
}

fs.writeFileSync(configPath, buildOpenSslConfig(hosts), "utf-8");

if (force) {
  for (const filePath of [rootCertPath, rootKeyPath, serverCertPath, serverKeyPath]) {
    if (fs.existsSync(filePath)) {
      fs.rmSync(filePath, { force: true });
    }
  }
}

const mountTarget = "/work";
const normalizedOutputDir = resolvedOutputDir.replace(/\\/g, "/");
const shellScript = `
set -e
apk add --no-cache openssl >/dev/null
if [ ! -f "${mountTarget}/rootCA.key" ] || [ ! -f "${mountTarget}/rootCA.crt" ]; then
  openssl genrsa -out "${mountTarget}/rootCA.key" 4096
  openssl req -x509 -new -nodes -key "${mountTarget}/rootCA.key" -sha256 -days 3650 -out "${mountTarget}/rootCA.crt" -subj "/CN=BotLeva Root CA" -config "${mountTarget}/openssl.cnf" -extensions v3_ca
fi
openssl genrsa -out "${mountTarget}/server.key" 2048
openssl req -new -key "${mountTarget}/server.key" -out "${mountTarget}/server.csr" -config "${mountTarget}/openssl.cnf"
openssl x509 -req -in "${mountTarget}/server.csr" -CA "${mountTarget}/rootCA.crt" -CAkey "${mountTarget}/rootCA.key" -CAcreateserial -out "${mountTarget}/server.crt" -days 825 -sha256 -extensions v3_req -extfile "${mountTarget}/openssl.cnf"
rm -f "${mountTarget}/server.csr"
`;

run("docker", [
  "run",
  "--rm",
  "-v",
  `${normalizedOutputDir}:${mountTarget}`,
  "alpine:3.20",
  "sh",
  "-lc",
  shellScript,
]);

fs.writeFileSync(
  metadataPath,
  JSON.stringify(
    {
      ...expectedMetadata,
      generatedAt: new Date().toISOString(),
    },
    null,
    2,
  ),
  "utf-8",
);

console.log(`Certificates generated in ${resolvedOutputDir}`);
