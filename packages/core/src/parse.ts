// Separate entry so apps can load the (large) SQL/DBML compilers lazily.
export { parseSchema, friendlyMessage, type Diagnostic, type ParseResult, type SourceLanguage } from "./parse/index";
