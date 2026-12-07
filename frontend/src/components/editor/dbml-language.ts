import { StreamLanguage, type StringStream } from "@codemirror/language";

const KEYWORDS = /^(Table|TableGroup|Ref|Enum|Project|Note|indexes|as|TablePartial|Records)\b/i;
const SETTINGS = /^(pk|primary key|increment|not null|null|unique|default|note|ref|name|type|delete|update|headercolor|cascade|restrict|set null|set default|no action)\b/i;

interface State {
  inBracket: boolean;
}

/** Small DBML highlighter: keywords, settings in [brackets], strings, `expressions`, comments. */
export const dbmlLanguage = StreamLanguage.define<State>({
  name: "dbml",
  startState: () => ({ inBracket: false }),
  token(stream: StringStream, state: State) {
    if (stream.eatSpace()) return null;
    if (stream.match("//")) {
      stream.skipToEnd();
      return "comment";
    }
    if (stream.match("'''")) {
      while (!stream.eol() && !stream.match("'''")) stream.next();
      return "string";
    }
    if (stream.match(/^'(?:[^'\\]|\\.)*'?/)) return "string";
    if (stream.match(/^`[^`]*`?/)) return "string.special";
    if (stream.match(/^"(?:[^"\\]|\\.)*"?/)) return "variableName";
    if (stream.match(/^#[0-9a-fA-F]{3,8}\b/)) return "number";
    if (stream.match(/^-?\d+(\.\d+)?/)) return "number";
    if (stream.eat("[")) {
      state.inBracket = true;
      return "bracket";
    }
    if (stream.eat("]")) {
      state.inBracket = false;
      return "bracket";
    }
    if (stream.match(/^(<>|<|>|-)/)) return "operator";
    if (state.inBracket && stream.match(SETTINGS)) return "keyword";
    if (stream.sol() || /[\s{]/.test(stream.string.charAt(stream.start - 1) || " ")) {
      if (stream.match(KEYWORDS)) return "keyword";
    }
    if (stream.match(/^[A-Za-z_][\w$]*/)) {
      // A word after a column name is its type.
      const before = stream.string.slice(0, stream.start).trim();
      return /^[\w"]+$/.test(before) && !state.inBracket ? "typeName" : "variableName";
    }
    stream.next();
    return null;
  },
  languageData: { commentTokens: { line: "//" } },
});
