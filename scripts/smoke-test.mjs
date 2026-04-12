const args = process.argv.slice(2)

function readFlag(flagName) {
  const index = args.indexOf(flagName)
  if (index === -1) {
    return undefined
  }

  return args[index + 1]
}

const baseUrl = readFlag('--base-url') ?? process.env.SMOKE_BASE_URL ?? 'http://127.0.0.1:8787'
const withToolCall = args.includes('--with-tool-call')
const toolName = readFlag('--tool-name') ?? 'search_people'

function createHeaders(extra = {}) {
  return {
    accept: 'application/json, text/event-stream',
    'content-type': 'application/json',
    ...extra,
  }
}

async function postJson(pathname, body, extraHeaders) {
  const response = await fetch(new URL(pathname, baseUrl), {
    method: 'POST',
    headers: createHeaders(extraHeaders),
    body: JSON.stringify(body),
  })

  const text = await response.text()
  return {
    status: response.status,
    text,
    json: text ? JSON.parse(text) : null,
  }
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message)
  }
}

function defaultToolArguments(name) {
  switch (name) {
    case 'search_companies':
      return { query: 'figma' }
    case 'map_company_people':
      return { company: 'Figma', targetRole: 'Product leadership' }
    case 'research_person':
      return { name: 'Jane Doe', company: 'Figma', title: 'VP Product' }
    case 'research_company':
      return { name: 'Figma' }
    case 'search_people':
    default:
      return { query: 'vp product at figma' }
  }
}

async function main() {
  const health = await fetch(new URL('/health', baseUrl))
  const healthJson = await health.json()
  assert(health.ok, `Health check failed with status ${health.status}`)
  assert(healthJson.ok === true, 'Health payload did not report ok=true')

  const init = await postJson('/mcp', {
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'smoke-test', version: '1.0.0' },
    },
  })

  assert(init.status === 200, `Initialize failed with status ${init.status}`)

  const initialized = await postJson('/mcp', {
    jsonrpc: '2.0',
    method: 'notifications/initialized',
    params: {},
  })

  assert(initialized.status === 202 || initialized.status === 200, 'Initialized notification failed')

  const list = await postJson('/mcp', {
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/list',
    params: {},
  })

  assert(list.status === 200, `tools/list failed with status ${list.status}`)
  const toolNames = list.json?.result?.tools?.map(tool => tool.name) ?? []
  const expectedTools = [
    'search_people',
    'search_companies',
    'map_company_people',
    'research_person',
    'research_company',
  ]

  for (const expectedTool of expectedTools) {
    assert(toolNames.includes(expectedTool), `tools/list is missing ${expectedTool}`)
  }

  let toolCallSummary = 'skipped'

  if (withToolCall) {
    const result = await postJson('/mcp', {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: {
        name: toolName,
        arguments: defaultToolArguments(toolName),
      },
    })

    assert(result.status === 200, `tools/call failed with status ${result.status}`)
    assert(result.json?.result, 'tools/call response did not include a result payload')
    toolCallSummary = toolName
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        baseUrl,
        health: healthJson,
        tools: toolNames,
        toolCall: toolCallSummary,
      },
      null,
      2,
    ),
  )
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
})
