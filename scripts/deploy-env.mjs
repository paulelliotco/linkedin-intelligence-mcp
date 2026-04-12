import { spawn } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

const [envName, defaultMessage, ...forwardArgs] = process.argv.slice(2)

if (!envName || !defaultMessage) {
  throw new Error('Usage: node scripts/deploy-env.mjs <env> <default-message> [wrangler args...]')
}

function secretNameForEnv(name) {
  switch (name) {
    case 'staging':
      return 'EXA_API_KEY_STAGING'
    case 'production':
      return 'EXA_API_KEY_PRODUCTION'
    default:
      return 'EXA_API_KEY'
  }
}

async function main() {
  const secretEnvName = secretNameForEnv(envName)
  const secretValue = process.env[secretEnvName] ?? process.env.EXA_API_KEY

  if (!secretValue) {
    throw new Error(`Missing ${secretEnvName}. Set it in the shell before deploying ${envName}.`)
  }

  const tempDir = await mkdtemp(path.join(tmpdir(), 'linkedin-intelligence-mcp-'))
  const secretsFile = path.join(tempDir, `${envName}.env`)
  await writeFile(secretsFile, `EXA_API_KEY=${secretValue}\n`)

  const args = ['wrangler', 'deploy', '--env', envName, '--secrets-file', secretsFile, '--strict']

  if (!forwardArgs.includes('--message')) {
    args.push('--message', defaultMessage)
  }

  args.push(...forwardArgs)

  try {
    const exitCode = await new Promise((resolve, reject) => {
      const child = spawn('npx', args, {
        stdio: 'inherit',
        env: process.env,
      })

      child.on('error', reject)
      child.on('exit', code => resolve(code ?? 1))
    })

    process.exit(exitCode)
  } finally {
    await rm(tempDir, { recursive: true, force: true })
  }
}

await main()
