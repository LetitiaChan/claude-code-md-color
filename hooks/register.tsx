import type { Register } from 'claude-code'

import { hasMarks, parseInline, splitBlocks } from './parse'
import type { Span } from './parse'

// Catppuccin Mocha, the palette Codex's TUI defaults to on a dark terminal.
const BOLD_COLOR = '#f38ba8' // red/pink
const CODE_COLOR = '#a6e3a1' // green

export const register: Register = on => {
  on('ui.render', { component: 'AssistantMessage' }, ($, e, next) => {
    if (e.surface !== 'terminal' || e.props.isSummary || !hasMarks(e.props.text)) {
      return next(e)
    }

    const blocks = splitBlocks(e.props.text)
    if (!blocks.some(b => b.kind !== 'md')) {
      return next(e)
    }

    const { Box, Text, Markdown } = $.ui.resolve(e)

    const runs = (line: string, key: string) =>
      parseInline(line).map((s: Span, j: number) =>
        s.code ? (
          <Text key={`${key}-${j}`} color={CODE_COLOR} weight={s.bold ? 'bold' : undefined}>
            {s.text}
          </Text>
        ) : s.bold ? (
          <Text key={`${key}-${j}`} color={BOLD_COLOR} weight="bold">
            {s.text}
          </Text>
        ) : (
          s.text
        ),
      )

    const body = blocks.map((b, bi) => {
      const top = bi > 0 ? 1 : 0
      if (b.kind === 'md') {
        return (
          <Box key={`b${bi}`} marginTop={top}>
            <Markdown text={b.text} />
          </Box>
        )
      }
      if (b.kind === 'para') {
        return (
          <Box key={`b${bi}`} marginTop={top} flexDirection="column">
            {b.lines.map((l, li) => (
              <Text key={`p${bi}-${li}`}>{runs(l, `p${bi}-${li}`)}</Text>
            ))}
          </Box>
        )
      }
      return (
        <Box key={`b${bi}`} marginTop={top} flexDirection="column">
          {b.items.map((it, ii) => (
            <Box key={`l${bi}-${ii}`} flexDirection="row" paddingLeft={it.indent}>
              <Text>{`${it.marker} `}</Text>
              <Box flexDirection="column" flexShrink={1}>
                {it.lines.map((l, li) => (
                  <Text key={`l${bi}-${ii}-${li}`}>{runs(l, `l${bi}-${ii}-${li}`)}</Text>
                ))}
              </Box>
            </Box>
          ))}
        </Box>
      )
    })

    return (
      <Box flexDirection="row" marginTop={1}>
        <Box width={2} flexShrink={0}>
          <Text>{e.props.isFirstOfReply ? '●' : ''}</Text>
        </Box>
        <Box flexDirection="column" flexGrow={1} flexShrink={1}>
          {body}
        </Box>
      </Box>
    )
  })
}
