import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'

export function toSuccessResult(structuredContent: Record<string, unknown>): CallToolResult {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(structuredContent, null, 2),
      },
    ],
    structuredContent,
  }
}
