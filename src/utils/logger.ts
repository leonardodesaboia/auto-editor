type LogLevel = 'info' | 'success' | 'warn' | 'error' | 'debug'

const PREFIX: Record<LogLevel, string> = {
  info:    'ℹ️  ',
  success: '✅ ',
  warn:    '⚠️  ',
  error:   '❌ ',
  debug:   '🔍 ',
}

export const logger = {
  info:    (msg: string) => console.log(`  ${PREFIX.info}${msg}`),
  success: (msg: string) => console.log(`  ${PREFIX.success}${msg}`),
  warn:    (msg: string) => console.warn(`  ${PREFIX.warn}${msg}`),
  error:   (msg: string) => console.error(`  ${PREFIX.error}${msg}`),
  debug:   (msg: string) => console.log(`  ${PREFIX.debug}${msg}`),
  section: (title: string) => {
    const line = '─'.repeat(52)
    console.log(`\n${line}\n📹  ${title}\n${line}`)
  },
  summary: (ok: number, failed: number) => {
    console.log(`\n${'═'.repeat(52)}`)
    console.log(`  Batch completo: ${ok} processados, ${failed} erros`)
    console.log(`${'═'.repeat(52)}\n`)
  },
}
