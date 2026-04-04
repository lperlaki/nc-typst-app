import { StreamLanguage, StreamParser } from '@codemirror/language'
import { tags as t } from '@lezer/highlight'

// Typst syntax highlighting parser for CodeMirror 6
const typstParser: StreamParser<unknown> = {
  name: 'typst',

  startState() {
    return {
      inCodeBlock: false,
      inMathMode: false,
      inRawBlock: false,
      codeBlockDepth: 0,
    }
  },

  token(stream, state) {
    // Handle whitespace
    if (stream.eatSpace()) return null

    // Line comments: //
    if (stream.match('//')) {
      stream.skipToEnd()
      return t.comment
    }

    // Block comments: /* */
    if (stream.match('/*')) {
      while (!stream.match('*/')) {
        if (stream.next() == null) break
      }
      return t.comment
    }

    // Raw blocks: ``` ... ```
    if (stream.match('```')) {
      state.inRawBlock = !state.inRawBlock
      return t.meta
    }

    if (state.inRawBlock) {
      stream.skipToEnd()
      return t.string
    }

    // Headings: =, ==, ===, etc.
    if (stream.match(/^=+/)) {
      return t.heading
    }

    // Labels: <label>
    if (stream.match('<')) {
      stream.match(/[^>]+/)
      stream.match('>')
      return t.labelName
    }

    // References: @ref
    if (stream.match('@')) {
      stream.match(/[a-zA-Z0-9_-]+/)
      return t.link
    }

    // Math mode: $ ... $
    if (stream.match('$')) {
      state.inMathMode = !state.inMathMode
      return t.operator
    }

    if (state.inMathMode) {
      // Math content
      if (stream.match(/^[^$\\]+/)) {
        return t.number
      }
      if (stream.match('\\')) {
        stream.match(/[a-zA-Z]+/)
        return t.keyword
      }
      stream.next()
      return t.number
    }

    // Code blocks: #{ ... }
    if (stream.match('#{')) {
      state.inCodeBlock = true
      state.codeBlockDepth = 1
      return t.brace
    }

    if (state.inCodeBlock) {
      // Track nested braces
      const ch = stream.next()
      if (ch === '{') state.codeBlockDepth++
      if (ch === '}') {
        state.codeBlockDepth--
        if (state.codeBlockDepth === 0) {
          state.inCodeBlock = false
          return t.brace
        }
      }
      return t.variableName
    }

    // Inline code: #func, #var
    if (stream.match('#')) {
      if (stream.match(/[a-zA-Z_][a-zA-Z0-9_-]*/)) {
        return t.functionName
      }
      return t.operator
    }

    // Bold: *text*
    if (stream.match('*')) {
      stream.match(/^[^*]+/)
      stream.match('*')
      return t.strong
    }

    // Emphasis: _text_
    if (stream.match('_')) {
      stream.match(/^[^_]+/)
      stream.match('_')
      return t.emphasis
    }

    // Lists: -, +, *
    if (stream.match(/^[-+*] /)) {
      return t.listMark
    }

    // Links
    if (stream.match(/https?:\/\/[^\s)]+/)) {
      return t.link
    }

    // Strings
    if (stream.match('"')) {
      while (!stream.match('"')) {
        if (stream.next() == null) break
      }
      return t.string
    }

    // Numbers
    if (stream.match(/^[0-9]+(\.[0-9]+)?(pt|cm|mm|in|em|fr|%|deg|rad|grad|turn)?/)) {
      return t.number
    }

    // Keywords
    if (stream.match(/^(set|show|let|import|include|if|else|for|in|while|break|continue|return|context|none|auto|true|false)\b/)) {
      return t.keyword
    }

    // Default: consume one character
    stream.next()
    return null
  },
}

// Export the Typst language extension
export const typstLanguage = StreamLanguage.define(typstParser)

// Define custom tag styles for Typst
export const typstHighlightStyle = [
  { tag: t.heading, fontWeight: 'bold', color: '#d73a49' },
  { tag: t.comment, color: '#6a737d', fontStyle: 'italic' },
  { tag: t.string, color: '#032f62' },
  { tag: t.keyword, color: '#d73a49', fontWeight: 'bold' },
  { tag: t.functionName, color: '#6f42c1' },
  { tag: t.variableName, color: '#e36209' },
  { tag: t.number, color: '#005cc5' },
  { tag: t.link, color: '#032f62', textDecoration: 'underline' },
  { tag: t.labelName, color: '#6f42c1' },
  { tag: t.strong, fontWeight: 'bold' },
  { tag: t.emphasis, fontStyle: 'italic' },
  { tag: t.listMark, color: '#d73a49' },
  { tag: t.meta, backgroundColor: '#f6f8fa', color: '#24292e' },
  { tag: t.brace, color: '#24292e' },
  { tag: t.operator, color: '#d73a49' },
]
