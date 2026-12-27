#!/usr/bin/env node
// chochin 1.0.5
import { createRequire } from "node:module"; const require = createRequire(import.meta.url);
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
  get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
}) : x)(function(x) {
  if (typeof require !== "undefined") return require.apply(this, arguments);
  throw Error('Dynamic require of "' + x + '" is not supported');
});
var __commonJS = (cb, mod) => function __require2() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/picomatch/lib/constants.js
var require_constants = __commonJS({
  "node_modules/picomatch/lib/constants.js"(exports, module) {
    "use strict";
    var WIN_SLASH = "\\\\/";
    var WIN_NO_SLASH = `[^${WIN_SLASH}]`;
    var DEFAULT_MAX_EXTGLOB_RECURSION = 0;
    var DOT_LITERAL = "\\.";
    var PLUS_LITERAL = "\\+";
    var QMARK_LITERAL = "\\?";
    var SLASH_LITERAL = "\\/";
    var ONE_CHAR = "(?=.)";
    var QMARK = "[^/]";
    var END_ANCHOR = `(?:${SLASH_LITERAL}|$)`;
    var START_ANCHOR = `(?:^|${SLASH_LITERAL})`;
    var DOTS_SLASH = `${DOT_LITERAL}{1,2}${END_ANCHOR}`;
    var NO_DOT = `(?!${DOT_LITERAL})`;
    var NO_DOTS = `(?!${START_ANCHOR}${DOTS_SLASH})`;
    var NO_DOT_SLASH = `(?!${DOT_LITERAL}{0,1}${END_ANCHOR})`;
    var NO_DOTS_SLASH = `(?!${DOTS_SLASH})`;
    var QMARK_NO_DOT = `[^.${SLASH_LITERAL}]`;
    var STAR = `${QMARK}*?`;
    var SEP = "/";
    var POSIX_CHARS = {
      DOT_LITERAL,
      PLUS_LITERAL,
      QMARK_LITERAL,
      SLASH_LITERAL,
      ONE_CHAR,
      QMARK,
      END_ANCHOR,
      DOTS_SLASH,
      NO_DOT,
      NO_DOTS,
      NO_DOT_SLASH,
      NO_DOTS_SLASH,
      QMARK_NO_DOT,
      STAR,
      START_ANCHOR,
      SEP
    };
    var WINDOWS_CHARS = {
      ...POSIX_CHARS,
      SLASH_LITERAL: `[${WIN_SLASH}]`,
      QMARK: WIN_NO_SLASH,
      STAR: `${WIN_NO_SLASH}*?`,
      DOTS_SLASH: `${DOT_LITERAL}{1,2}(?:[${WIN_SLASH}]|$)`,
      NO_DOT: `(?!${DOT_LITERAL})`,
      NO_DOTS: `(?!(?:^|[${WIN_SLASH}])${DOT_LITERAL}{1,2}(?:[${WIN_SLASH}]|$))`,
      NO_DOT_SLASH: `(?!${DOT_LITERAL}{0,1}(?:[${WIN_SLASH}]|$))`,
      NO_DOTS_SLASH: `(?!${DOT_LITERAL}{1,2}(?:[${WIN_SLASH}]|$))`,
      QMARK_NO_DOT: `[^.${WIN_SLASH}]`,
      START_ANCHOR: `(?:^|[${WIN_SLASH}])`,
      END_ANCHOR: `(?:[${WIN_SLASH}]|$)`,
      SEP: "\\"
    };
    var POSIX_REGEX_SOURCE = {
      __proto__: null,
      alnum: "a-zA-Z0-9",
      alpha: "a-zA-Z",
      ascii: "\\x00-\\x7F",
      blank: " \\t",
      cntrl: "\\x00-\\x1F\\x7F",
      digit: "0-9",
      graph: "\\x21-\\x7E",
      lower: "a-z",
      print: "\\x20-\\x7E ",
      punct: "\\-!\"#$%&'()\\*+,./:;<=>?@[\\]^_`{|}~",
      space: " \\t\\r\\n\\v\\f",
      upper: "A-Z",
      word: "A-Za-z0-9_",
      xdigit: "A-Fa-f0-9"
    };
    module.exports = {
      DEFAULT_MAX_EXTGLOB_RECURSION,
      MAX_LENGTH: 1024 * 64,
      POSIX_REGEX_SOURCE,
      // regular expressions
      REGEX_BACKSLASH: /\\(?![*+?^${}(|)[\]])/g,
      REGEX_NON_SPECIAL_CHARS: /^[^@![\].,$*+?^{}()|\\/]+/,
      REGEX_SPECIAL_CHARS: /[-*+?.^${}(|)[\]]/,
      REGEX_SPECIAL_CHARS_BACKREF: /(\\?)((\W)(\3*))/g,
      REGEX_SPECIAL_CHARS_GLOBAL: /([-*+?.^${}(|)[\]])/g,
      REGEX_REMOVE_BACKSLASH: /(?:\[.*?[^\\]\]|\\(?=.))/g,
      // Replace globs with equivalent patterns to reduce parsing time.
      REPLACEMENTS: {
        __proto__: null,
        "***": "*",
        "**/**": "**",
        "**/**/**": "**"
      },
      // Digits
      CHAR_0: 48,
      /* 0 */
      CHAR_9: 57,
      /* 9 */
      // Alphabet chars.
      CHAR_UPPERCASE_A: 65,
      /* A */
      CHAR_LOWERCASE_A: 97,
      /* a */
      CHAR_UPPERCASE_Z: 90,
      /* Z */
      CHAR_LOWERCASE_Z: 122,
      /* z */
      CHAR_LEFT_PARENTHESES: 40,
      /* ( */
      CHAR_RIGHT_PARENTHESES: 41,
      /* ) */
      CHAR_ASTERISK: 42,
      /* * */
      // Non-alphabetic chars.
      CHAR_AMPERSAND: 38,
      /* & */
      CHAR_AT: 64,
      /* @ */
      CHAR_BACKWARD_SLASH: 92,
      /* \ */
      CHAR_CARRIAGE_RETURN: 13,
      /* \r */
      CHAR_CIRCUMFLEX_ACCENT: 94,
      /* ^ */
      CHAR_COLON: 58,
      /* : */
      CHAR_COMMA: 44,
      /* , */
      CHAR_DOT: 46,
      /* . */
      CHAR_DOUBLE_QUOTE: 34,
      /* " */
      CHAR_EQUAL: 61,
      /* = */
      CHAR_EXCLAMATION_MARK: 33,
      /* ! */
      CHAR_FORM_FEED: 12,
      /* \f */
      CHAR_FORWARD_SLASH: 47,
      /* / */
      CHAR_GRAVE_ACCENT: 96,
      /* ` */
      CHAR_HASH: 35,
      /* # */
      CHAR_HYPHEN_MINUS: 45,
      /* - */
      CHAR_LEFT_ANGLE_BRACKET: 60,
      /* < */
      CHAR_LEFT_CURLY_BRACE: 123,
      /* { */
      CHAR_LEFT_SQUARE_BRACKET: 91,
      /* [ */
      CHAR_LINE_FEED: 10,
      /* \n */
      CHAR_NO_BREAK_SPACE: 160,
      /* \u00A0 */
      CHAR_PERCENT: 37,
      /* % */
      CHAR_PLUS: 43,
      /* + */
      CHAR_QUESTION_MARK: 63,
      /* ? */
      CHAR_RIGHT_ANGLE_BRACKET: 62,
      /* > */
      CHAR_RIGHT_CURLY_BRACE: 125,
      /* } */
      CHAR_RIGHT_SQUARE_BRACKET: 93,
      /* ] */
      CHAR_SEMICOLON: 59,
      /* ; */
      CHAR_SINGLE_QUOTE: 39,
      /* ' */
      CHAR_SPACE: 32,
      /*   */
      CHAR_TAB: 9,
      /* \t */
      CHAR_UNDERSCORE: 95,
      /* _ */
      CHAR_VERTICAL_LINE: 124,
      /* | */
      CHAR_ZERO_WIDTH_NOBREAK_SPACE: 65279,
      /* \uFEFF */
      /**
       * Create EXTGLOB_CHARS
       */
      extglobChars(chars) {
        return {
          "!": { type: "negate", open: "(?:(?!(?:", close: `))${chars.STAR})` },
          "?": { type: "qmark", open: "(?:", close: ")?" },
          "+": { type: "plus", open: "(?:", close: ")+" },
          "*": { type: "star", open: "(?:", close: ")*" },
          "@": { type: "at", open: "(?:", close: ")" }
        };
      },
      /**
       * Create GLOB_CHARS
       */
      globChars(win322) {
        return win322 === true ? WINDOWS_CHARS : POSIX_CHARS;
      }
    };
  }
});

// node_modules/picomatch/lib/utils.js
var require_utils = __commonJS({
  "node_modules/picomatch/lib/utils.js"(exports) {
    "use strict";
    var {
      REGEX_BACKSLASH,
      REGEX_REMOVE_BACKSLASH,
      REGEX_SPECIAL_CHARS,
      REGEX_SPECIAL_CHARS_GLOBAL
    } = require_constants();
    exports.isObject = (val) => val !== null && typeof val === "object" && !Array.isArray(val);
    exports.hasRegexChars = (str) => REGEX_SPECIAL_CHARS.test(str);
    exports.isRegexChar = (str) => str.length === 1 && exports.hasRegexChars(str);
    exports.escapeRegex = (str) => str.replace(REGEX_SPECIAL_CHARS_GLOBAL, "\\$1");
    exports.toPosixSlashes = (str) => str.replace(REGEX_BACKSLASH, "/");
    exports.isWindows = () => {
      if (typeof navigator !== "undefined" && navigator.platform) {
        const platform = navigator.platform.toLowerCase();
        return platform === "win32" || platform === "windows";
      }
      if (typeof process !== "undefined" && process.platform) {
        return process.platform === "win32";
      }
      return false;
    };
    exports.removeBackslashes = (str) => {
      return str.replace(REGEX_REMOVE_BACKSLASH, (match) => {
        return match === "\\" ? "" : match;
      });
    };
    exports.escapeLast = (input, char, lastIdx) => {
      const idx = input.lastIndexOf(char, lastIdx);
      if (idx === -1) return input;
      if (input[idx - 1] === "\\") return exports.escapeLast(input, char, idx - 1);
      return `${input.slice(0, idx)}\\${input.slice(idx)}`;
    };
    exports.removePrefix = (input, state = {}) => {
      let output = input;
      if (output.startsWith("./")) {
        output = output.slice(2);
        state.prefix = "./";
      }
      return output;
    };
    exports.wrapOutput = (input, state = {}, options = {}) => {
      const prepend = options.contains ? "" : "^";
      const append = options.contains ? "" : "$";
      let output = `${prepend}(?:${input})${append}`;
      if (state.negated === true) {
        output = `(?:^(?!${output}).*$)`;
      }
      return output;
    };
    exports.basename = (path, { windows } = {}) => {
      const segs = path.split(windows ? /[\\/]/ : "/");
      const last = segs[segs.length - 1];
      if (last === "") {
        return segs[segs.length - 2];
      }
      return last;
    };
  }
});

// node_modules/picomatch/lib/scan.js
var require_scan = __commonJS({
  "node_modules/picomatch/lib/scan.js"(exports, module) {
    "use strict";
    var utils = require_utils();
    var {
      CHAR_ASTERISK,
      /* * */
      CHAR_AT,
      /* @ */
      CHAR_BACKWARD_SLASH,
      /* \ */
      CHAR_COMMA,
      /* , */
      CHAR_DOT,
      /* . */
      CHAR_EXCLAMATION_MARK,
      /* ! */
      CHAR_FORWARD_SLASH,
      /* / */
      CHAR_LEFT_CURLY_BRACE,
      /* { */
      CHAR_LEFT_PARENTHESES,
      /* ( */
      CHAR_LEFT_SQUARE_BRACKET,
      /* [ */
      CHAR_PLUS,
      /* + */
      CHAR_QUESTION_MARK,
      /* ? */
      CHAR_RIGHT_CURLY_BRACE,
      /* } */
      CHAR_RIGHT_PARENTHESES,
      /* ) */
      CHAR_RIGHT_SQUARE_BRACKET
      /* ] */
    } = require_constants();
    var isPathSeparator = (code) => {
      return code === CHAR_FORWARD_SLASH || code === CHAR_BACKWARD_SLASH;
    };
    var depth = (token) => {
      if (token.isPrefix !== true) {
        token.depth = token.isGlobstar ? Infinity : 1;
      }
    };
    var scan = (input, options) => {
      const opts = options || {};
      const length = input.length - 1;
      const scanToEnd = opts.parts === true || opts.tokens === true || opts.scanToEnd === true;
      const slashes = [];
      const tokens = [];
      const parts = [];
      let str = input;
      let index = -1;
      let start = 0;
      let lastIndex = 0;
      let isBrace = false;
      let isBracket = false;
      let isGlob = false;
      let isExtglob = false;
      let isGlobstar = false;
      let braceEscaped = false;
      let backslashes = false;
      let negated = false;
      let negatedExtglob = false;
      let finished = false;
      let braces = 0;
      let prev;
      let code;
      let token = { value: "", depth: 0, isGlob: false };
      const eos = () => index >= length;
      const peek = () => str.charCodeAt(index + 1);
      const advance = () => {
        prev = code;
        return str.charCodeAt(++index);
      };
      while (index < length) {
        code = advance();
        let next;
        if (code === CHAR_BACKWARD_SLASH) {
          backslashes = token.backslashes = true;
          code = advance();
          if (code === CHAR_LEFT_CURLY_BRACE) {
            braceEscaped = true;
          }
          continue;
        }
        if (braceEscaped === true || code === CHAR_LEFT_CURLY_BRACE) {
          braces++;
          while (eos() !== true && (code = advance())) {
            if (code === CHAR_BACKWARD_SLASH) {
              backslashes = token.backslashes = true;
              advance();
              continue;
            }
            if (code === CHAR_LEFT_CURLY_BRACE) {
              braces++;
              continue;
            }
            if (braceEscaped !== true && code === CHAR_DOT && (code = advance()) === CHAR_DOT) {
              isBrace = token.isBrace = true;
              isGlob = token.isGlob = true;
              finished = true;
              if (scanToEnd === true) {
                continue;
              }
              break;
            }
            if (braceEscaped !== true && code === CHAR_COMMA) {
              isBrace = token.isBrace = true;
              isGlob = token.isGlob = true;
              finished = true;
              if (scanToEnd === true) {
                continue;
              }
              break;
            }
            if (code === CHAR_RIGHT_CURLY_BRACE) {
              braces--;
              if (braces === 0) {
                braceEscaped = false;
                isBrace = token.isBrace = true;
                finished = true;
                break;
              }
            }
          }
          if (scanToEnd === true) {
            continue;
          }
          break;
        }
        if (code === CHAR_FORWARD_SLASH) {
          slashes.push(index);
          tokens.push(token);
          token = { value: "", depth: 0, isGlob: false };
          if (finished === true) continue;
          if (prev === CHAR_DOT && index === start + 1) {
            start += 2;
            continue;
          }
          lastIndex = index + 1;
          continue;
        }
        if (opts.noext !== true) {
          const isExtglobChar = code === CHAR_PLUS || code === CHAR_AT || code === CHAR_ASTERISK || code === CHAR_QUESTION_MARK || code === CHAR_EXCLAMATION_MARK;
          if (isExtglobChar === true && peek() === CHAR_LEFT_PARENTHESES) {
            isGlob = token.isGlob = true;
            isExtglob = token.isExtglob = true;
            finished = true;
            if (code === CHAR_EXCLAMATION_MARK && index === start) {
              negatedExtglob = true;
            }
            if (scanToEnd === true) {
              let parens = 0;
              while (eos() !== true && (code = advance())) {
                if (code === CHAR_BACKWARD_SLASH) {
                  backslashes = token.backslashes = true;
                  advance();
                  continue;
                }
                if (code === CHAR_LEFT_PARENTHESES) {
                  parens++;
                  continue;
                }
                if (code === CHAR_RIGHT_PARENTHESES && --parens === 0) {
                  finished = true;
                  break;
                }
              }
              continue;
            }
            break;
          }
        }
        if (code === CHAR_ASTERISK) {
          if (prev === CHAR_ASTERISK) isGlobstar = token.isGlobstar = true;
          isGlob = token.isGlob = true;
          finished = true;
          if (scanToEnd === true) {
            continue;
          }
          break;
        }
        if (code === CHAR_QUESTION_MARK) {
          isGlob = token.isGlob = true;
          finished = true;
          if (scanToEnd === true) {
            continue;
          }
          break;
        }
        if (code === CHAR_LEFT_SQUARE_BRACKET) {
          while (eos() !== true && (next = advance())) {
            if (next === CHAR_BACKWARD_SLASH) {
              backslashes = token.backslashes = true;
              advance();
              continue;
            }
            if (next === CHAR_RIGHT_SQUARE_BRACKET) {
              isBracket = token.isBracket = true;
              isGlob = token.isGlob = true;
              finished = true;
              break;
            }
          }
          if (scanToEnd === true) {
            continue;
          }
          break;
        }
        if (opts.nonegate !== true && code === CHAR_EXCLAMATION_MARK && index === start) {
          negated = token.negated = true;
          start++;
          continue;
        }
        if (opts.noparen !== true && code === CHAR_LEFT_PARENTHESES) {
          isGlob = token.isGlob = true;
          if (scanToEnd === true) {
            let parens = 1;
            while (eos() !== true && (code = advance())) {
              if (code === CHAR_BACKWARD_SLASH) {
                backslashes = token.backslashes = true;
                advance();
                continue;
              }
              if (code === CHAR_LEFT_PARENTHESES) {
                parens++;
                continue;
              }
              if (code === CHAR_RIGHT_PARENTHESES && --parens === 0) {
                finished = true;
                break;
              }
            }
            continue;
          }
          break;
        }
        if (isGlob === true) {
          finished = true;
          if (scanToEnd === true) {
            continue;
          }
          break;
        }
      }
      if (opts.noext === true) {
        isExtglob = false;
        isGlob = false;
      }
      let base = str;
      let prefix = "";
      let glob = "";
      if (start > 0) {
        prefix = str.slice(0, start);
        str = str.slice(start);
        lastIndex -= start;
      }
      if (base && isGlob === true && lastIndex > 0) {
        base = str.slice(0, lastIndex);
        glob = str.slice(lastIndex);
      } else if (isGlob === true) {
        base = "";
        glob = str;
      } else {
        base = str;
      }
      if (base && base !== "" && base !== "/" && base !== str) {
        if (isPathSeparator(base.charCodeAt(base.length - 1))) {
          base = base.slice(0, -1);
        }
      }
      if (opts.unescape === true) {
        if (glob) glob = utils.removeBackslashes(glob);
        if (base && backslashes === true) {
          base = utils.removeBackslashes(base);
        }
      }
      const state = {
        prefix,
        input,
        start,
        base,
        glob,
        isBrace,
        isBracket,
        isGlob,
        isExtglob,
        isGlobstar,
        negated,
        negatedExtglob
      };
      if (opts.tokens === true) {
        state.maxDepth = 0;
        if (!isPathSeparator(code)) {
          tokens.push(token);
        }
        state.tokens = tokens;
      }
      if (opts.parts === true || opts.tokens === true) {
        let prevIndex;
        for (let idx = 0; idx < slashes.length; idx++) {
          const n2 = prevIndex !== void 0 ? prevIndex + 1 : start;
          const i = slashes[idx];
          const value2 = input.slice(n2, i);
          if (opts.tokens) {
            if (idx === 0 && start !== 0) {
              tokens[idx].isPrefix = true;
              tokens[idx].value = prefix;
            } else {
              tokens[idx].value = value2;
            }
            depth(tokens[idx]);
            state.maxDepth += tokens[idx].depth;
          }
          if (i >= start) {
            parts.push(value2);
            prevIndex = i;
          }
        }
        const n = prevIndex !== void 0 ? prevIndex + 1 : start;
        const value = input.slice(n);
        parts.push(value);
        if (opts.tokens && prevIndex && prevIndex + 1 < input.length) {
          tokens[tokens.length - 1].value = value;
          depth(tokens[tokens.length - 1]);
          state.maxDepth += tokens[tokens.length - 1].depth;
        }
        state.slashes = slashes;
        state.parts = parts;
      }
      return state;
    };
    module.exports = scan;
  }
});

// node_modules/picomatch/lib/parse.js
var require_parse = __commonJS({
  "node_modules/picomatch/lib/parse.js"(exports, module) {
    "use strict";
    var constants = require_constants();
    var utils = require_utils();
    var {
      MAX_LENGTH,
      POSIX_REGEX_SOURCE,
      REGEX_NON_SPECIAL_CHARS,
      REGEX_SPECIAL_CHARS_BACKREF,
      REPLACEMENTS
    } = constants;
    var expandRange = (args, options) => {
      if (typeof options.expandRange === "function") {
        return options.expandRange(...args, options);
      }
      args.sort();
      const value = `[${args.join("-")}]`;
      try {
        new RegExp(value);
      } catch (ex) {
        return args.map((v) => utils.escapeRegex(v)).join("..");
      }
      return value;
    };
    var syntaxError = (type, char) => {
      return `Missing ${type}: "${char}" - use "\\\\${char}" to match literal characters`;
    };
    var splitTopLevel = (input) => {
      const parts = [];
      let bracket = 0;
      let paren = 0;
      let quote = 0;
      let value = "";
      let escaped = false;
      for (const ch of input) {
        if (escaped === true) {
          value += ch;
          escaped = false;
          continue;
        }
        if (ch === "\\") {
          value += ch;
          escaped = true;
          continue;
        }
        if (ch === '"') {
          quote = quote === 1 ? 0 : 1;
          value += ch;
          continue;
        }
        if (quote === 0) {
          if (ch === "[") {
            bracket++;
          } else if (ch === "]" && bracket > 0) {
            bracket--;
          } else if (bracket === 0) {
            if (ch === "(") {
              paren++;
            } else if (ch === ")" && paren > 0) {
              paren--;
            } else if (ch === "|" && paren === 0) {
              parts.push(value);
              value = "";
              continue;
            }
          }
        }
        value += ch;
      }
      parts.push(value);
      return parts;
    };
    var isPlainBranch = (branch) => {
      let escaped = false;
      for (const ch of branch) {
        if (escaped === true) {
          escaped = false;
          continue;
        }
        if (ch === "\\") {
          escaped = true;
          continue;
        }
        if (/[?*+@!()[\]{}]/.test(ch)) {
          return false;
        }
      }
      return true;
    };
    var normalizeSimpleBranch = (branch) => {
      let value = branch.trim();
      let changed = true;
      while (changed === true) {
        changed = false;
        if (/^@\([^\\()[\]{}|]+\)$/.test(value)) {
          value = value.slice(2, -1);
          changed = true;
        }
      }
      if (!isPlainBranch(value)) {
        return;
      }
      return value.replace(/\\(.)/g, "$1");
    };
    var hasRepeatedCharPrefixOverlap = (branches) => {
      const values = branches.map(normalizeSimpleBranch).filter(Boolean);
      for (let i = 0; i < values.length; i++) {
        for (let j = i + 1; j < values.length; j++) {
          const a = values[i];
          const b = values[j];
          const char = a[0];
          if (!char || a !== char.repeat(a.length) || b !== char.repeat(b.length)) {
            continue;
          }
          if (a === b || a.startsWith(b) || b.startsWith(a)) {
            return true;
          }
        }
      }
      return false;
    };
    var parseRepeatedExtglob = (pattern, requireEnd = true) => {
      if (pattern[0] !== "+" && pattern[0] !== "*" || pattern[1] !== "(") {
        return;
      }
      let bracket = 0;
      let paren = 0;
      let quote = 0;
      let escaped = false;
      for (let i = 1; i < pattern.length; i++) {
        const ch = pattern[i];
        if (escaped === true) {
          escaped = false;
          continue;
        }
        if (ch === "\\") {
          escaped = true;
          continue;
        }
        if (ch === '"') {
          quote = quote === 1 ? 0 : 1;
          continue;
        }
        if (quote === 1) {
          continue;
        }
        if (ch === "[") {
          bracket++;
          continue;
        }
        if (ch === "]" && bracket > 0) {
          bracket--;
          continue;
        }
        if (bracket > 0) {
          continue;
        }
        if (ch === "(") {
          paren++;
          continue;
        }
        if (ch === ")") {
          paren--;
          if (paren === 0) {
            if (requireEnd === true && i !== pattern.length - 1) {
              return;
            }
            return {
              type: pattern[0],
              body: pattern.slice(2, i),
              end: i
            };
          }
        }
      }
    };
    var buildCharClassStar = (chars) => {
      const source = chars.length === 1 ? utils.escapeRegex(chars[0]) : `[${chars.map((ch) => utils.escapeRegex(ch)).join("")}]`;
      return `${source}*`;
    };
    var getStarExtglobSequenceChars = (pattern) => {
      let index = 0;
      const chars = [];
      while (index < pattern.length) {
        const match = parseRepeatedExtglob(pattern.slice(index), false);
        if (!match || match.type !== "*") {
          return;
        }
        const branches = splitTopLevel(match.body).map((branch2) => branch2.trim());
        if (branches.length !== 1) {
          return;
        }
        const branch = normalizeSimpleBranch(branches[0]);
        if (!branch || branch.length !== 1) {
          return;
        }
        chars.push(branch);
        index += match.end + 1;
      }
      if (chars.length < 1) {
        return;
      }
      return chars;
    };
    var repeatedExtglobRecursion = (pattern) => {
      let depth = 0;
      let value = pattern.trim();
      let match = parseRepeatedExtglob(value);
      while (match) {
        depth++;
        value = match.body.trim();
        match = parseRepeatedExtglob(value);
      }
      return depth;
    };
    var analyzeRepeatedExtglob = (body, options) => {
      if (options.maxExtglobRecursion === false) {
        return { risky: false };
      }
      const max = typeof options.maxExtglobRecursion === "number" ? options.maxExtglobRecursion : constants.DEFAULT_MAX_EXTGLOB_RECURSION;
      const branches = splitTopLevel(body).map((branch) => branch.trim());
      if (branches.length > 1) {
        if (branches.some((branch) => branch === "") || branches.some((branch) => /^[*?]+$/.test(branch)) || hasRepeatedCharPrefixOverlap(branches)) {
          return { risky: true };
        }
      }
      const safeChars = [];
      let sawStarSequence = false;
      let combinable = true;
      for (const branch of branches) {
        const chars = getStarExtglobSequenceChars(branch);
        if (chars) {
          sawStarSequence = true;
          safeChars.push(...chars);
          continue;
        }
        const literal = normalizeSimpleBranch(branch);
        if (literal && literal.length === 1) {
          safeChars.push(literal);
          continue;
        }
        combinable = false;
        if (repeatedExtglobRecursion(branch) > max) {
          return { risky: true };
        }
      }
      if (sawStarSequence) {
        return combinable ? { risky: true, safeOutput: buildCharClassStar([...new Set(safeChars)]) } : { risky: true };
      }
      return { risky: false };
    };
    var parse = (input, options) => {
      if (typeof input !== "string") {
        throw new TypeError("Expected a string");
      }
      input = REPLACEMENTS[input] || input;
      const opts = { ...options };
      const max = typeof opts.maxLength === "number" ? Math.min(MAX_LENGTH, opts.maxLength) : MAX_LENGTH;
      let len = input.length;
      if (len > max) {
        throw new SyntaxError(`Input length: ${len}, exceeds maximum allowed length: ${max}`);
      }
      const bos = { type: "bos", value: "", output: opts.prepend || "" };
      const tokens = [bos];
      const capture = opts.capture ? "" : "?:";
      const PLATFORM_CHARS = constants.globChars(opts.windows);
      const EXTGLOB_CHARS = constants.extglobChars(PLATFORM_CHARS);
      const {
        DOT_LITERAL,
        PLUS_LITERAL,
        SLASH_LITERAL,
        ONE_CHAR,
        DOTS_SLASH,
        NO_DOT,
        NO_DOT_SLASH,
        NO_DOTS_SLASH,
        QMARK,
        QMARK_NO_DOT,
        STAR,
        START_ANCHOR
      } = PLATFORM_CHARS;
      const globstar = (opts2) => {
        return `(${capture}(?:(?!${START_ANCHOR}${opts2.dot ? DOTS_SLASH : DOT_LITERAL}).)*?)`;
      };
      const nodot = opts.dot ? "" : NO_DOT;
      const qmarkNoDot = opts.dot ? QMARK : QMARK_NO_DOT;
      let star = opts.bash === true ? globstar(opts) : STAR;
      if (opts.capture) {
        star = `(${star})`;
      }
      if (typeof opts.noext === "boolean") {
        opts.noextglob = opts.noext;
      }
      const state = {
        input,
        index: -1,
        start: 0,
        dot: opts.dot === true,
        consumed: "",
        output: "",
        prefix: "",
        backtrack: false,
        negated: false,
        brackets: 0,
        braces: 0,
        parens: 0,
        quotes: 0,
        globstar: false,
        tokens
      };
      input = utils.removePrefix(input, state);
      len = input.length;
      const extglobs = [];
      const braces = [];
      const stack = [];
      let prev = bos;
      let value;
      const eos = () => state.index === len - 1;
      const peek = state.peek = (n = 1) => input[state.index + n];
      const advance = state.advance = () => input[++state.index] || "";
      const remaining = () => input.slice(state.index + 1);
      const consume = (value2 = "", num = 0) => {
        state.consumed += value2;
        state.index += num;
      };
      const append = (token) => {
        state.output += token.output != null ? token.output : token.value;
        consume(token.value);
      };
      const negate = () => {
        let count = 1;
        while (peek() === "!" && (peek(2) !== "(" || peek(3) === "?")) {
          advance();
          state.start++;
          count++;
        }
        if (count % 2 === 0) {
          return false;
        }
        state.negated = true;
        state.start++;
        return true;
      };
      const increment = (type) => {
        state[type]++;
        stack.push(type);
      };
      const decrement = (type) => {
        state[type]--;
        stack.pop();
      };
      const push = (tok) => {
        if (prev.type === "globstar") {
          const isBrace = state.braces > 0 && (tok.type === "comma" || tok.type === "brace");
          const isExtglob = tok.extglob === true || extglobs.length && (tok.type === "pipe" || tok.type === "paren");
          if (tok.type !== "slash" && tok.type !== "paren" && !isBrace && !isExtglob) {
            state.output = state.output.slice(0, -prev.output.length);
            prev.type = "star";
            prev.value = "*";
            prev.output = star;
            state.output += prev.output;
          }
        }
        if (extglobs.length && tok.type !== "paren") {
          extglobs[extglobs.length - 1].inner += tok.value;
        }
        if (tok.value || tok.output) append(tok);
        if (prev && prev.type === "text" && tok.type === "text") {
          prev.output = (prev.output || prev.value) + tok.value;
          prev.value += tok.value;
          return;
        }
        tok.prev = prev;
        tokens.push(tok);
        prev = tok;
      };
      const extglobOpen = (type, value2) => {
        const token = { ...EXTGLOB_CHARS[value2], conditions: 1, inner: "" };
        token.prev = prev;
        token.parens = state.parens;
        token.output = state.output;
        token.startIndex = state.index;
        token.tokensIndex = tokens.length;
        const output = (opts.capture ? "(" : "") + token.open;
        increment("parens");
        push({ type, value: value2, output: state.output ? "" : ONE_CHAR });
        push({ type: "paren", extglob: true, value: advance(), output });
        extglobs.push(token);
      };
      const extglobClose = (token) => {
        const literal = input.slice(token.startIndex, state.index + 1);
        const body = input.slice(token.startIndex + 2, state.index);
        const analysis = analyzeRepeatedExtglob(body, opts);
        if ((token.type === "plus" || token.type === "star") && analysis.risky) {
          const safeOutput = analysis.safeOutput ? (token.output ? "" : ONE_CHAR) + (opts.capture ? `(${analysis.safeOutput})` : analysis.safeOutput) : void 0;
          const open = tokens[token.tokensIndex];
          open.type = "text";
          open.value = literal;
          open.output = safeOutput || utils.escapeRegex(literal);
          for (let i = token.tokensIndex + 1; i < tokens.length; i++) {
            tokens[i].value = "";
            tokens[i].output = "";
            delete tokens[i].suffix;
          }
          state.output = token.output + open.output;
          state.backtrack = true;
          push({ type: "paren", extglob: true, value, output: "" });
          decrement("parens");
          return;
        }
        let output = token.close + (opts.capture ? ")" : "");
        let rest;
        if (token.type === "negate") {
          let extglobStar = star;
          if (token.inner && token.inner.length > 1 && token.inner.includes("/")) {
            extglobStar = globstar(opts);
          }
          if (extglobStar !== star || eos() || /^\)+$/.test(remaining())) {
            output = token.close = `)$))${extglobStar}`;
          }
          if (token.inner.includes("*") && (rest = remaining()) && /^\.[^\\/.]+$/.test(rest)) {
            const expression = parse(rest, { ...options, fastpaths: false }).output;
            output = token.close = `)${expression})${extglobStar})`;
          }
          if (token.prev.type === "bos") {
            state.negatedExtglob = true;
          }
        }
        push({ type: "paren", extglob: true, value, output });
        decrement("parens");
      };
      if (opts.fastpaths !== false && !/(^[*!]|[/()[\]{}"])/.test(input)) {
        let backslashes = false;
        let output = input.replace(REGEX_SPECIAL_CHARS_BACKREF, (m, esc, chars, first, rest, index) => {
          if (first === "\\") {
            backslashes = true;
            return m;
          }
          if (first === "?") {
            if (esc) {
              return esc + first + (rest ? QMARK.repeat(rest.length) : "");
            }
            if (index === 0) {
              return qmarkNoDot + (rest ? QMARK.repeat(rest.length) : "");
            }
            return QMARK.repeat(chars.length);
          }
          if (first === ".") {
            return DOT_LITERAL.repeat(chars.length);
          }
          if (first === "*") {
            if (esc) {
              return esc + first + (rest ? star : "");
            }
            return star;
          }
          return esc ? m : `\\${m}`;
        });
        if (backslashes === true) {
          if (opts.unescape === true) {
            output = output.replace(/\\/g, "");
          } else {
            output = output.replace(/\\+/g, (m) => {
              return m.length % 2 === 0 ? "\\\\" : m ? "\\" : "";
            });
          }
        }
        if (output === input && opts.contains === true) {
          state.output = input;
          return state;
        }
        state.output = utils.wrapOutput(output, state, options);
        return state;
      }
      while (!eos()) {
        value = advance();
        if (value === "\0") {
          continue;
        }
        if (value === "\\") {
          const next = peek();
          if (next === "/" && opts.bash !== true) {
            continue;
          }
          if (next === "." || next === ";") {
            continue;
          }
          if (!next) {
            value += "\\";
            push({ type: "text", value });
            continue;
          }
          const match = /^\\+/.exec(remaining());
          let slashes = 0;
          if (match && match[0].length > 2) {
            slashes = match[0].length;
            state.index += slashes;
            if (slashes % 2 !== 0) {
              value += "\\";
            }
          }
          if (opts.unescape === true) {
            value = advance();
          } else {
            value += advance();
          }
          if (state.brackets === 0) {
            push({ type: "text", value });
            continue;
          }
        }
        if (state.brackets > 0 && (value !== "]" || prev.value === "[" || prev.value === "[^")) {
          if (opts.posix !== false && value === ":") {
            const inner = prev.value.slice(1);
            if (inner.includes("[")) {
              prev.posix = true;
              if (inner.includes(":")) {
                const idx = prev.value.lastIndexOf("[");
                const pre = prev.value.slice(0, idx);
                const rest2 = prev.value.slice(idx + 2);
                const posix = POSIX_REGEX_SOURCE[rest2];
                if (posix) {
                  prev.value = pre + posix;
                  state.backtrack = true;
                  advance();
                  if (!bos.output && tokens.indexOf(prev) === 1) {
                    bos.output = ONE_CHAR;
                  }
                  continue;
                }
              }
            }
          }
          if (value === "[" && peek() !== ":" || value === "-" && peek() === "]") {
            value = `\\${value}`;
          }
          if (value === "]" && (prev.value === "[" || prev.value === "[^")) {
            value = `\\${value}`;
          }
          if (opts.posix === true && value === "!" && prev.value === "[") {
            value = "^";
          }
          prev.value += value;
          append({ value });
          continue;
        }
        if (state.quotes === 1 && value !== '"') {
          value = utils.escapeRegex(value);
          prev.value += value;
          append({ value });
          continue;
        }
        if (value === '"') {
          state.quotes = state.quotes === 1 ? 0 : 1;
          if (opts.keepQuotes === true) {
            push({ type: "text", value });
          }
          continue;
        }
        if (value === "(") {
          increment("parens");
          push({ type: "paren", value });
          continue;
        }
        if (value === ")") {
          if (state.parens === 0 && opts.strictBrackets === true) {
            throw new SyntaxError(syntaxError("opening", "("));
          }
          const extglob = extglobs[extglobs.length - 1];
          if (extglob && state.parens === extglob.parens + 1) {
            extglobClose(extglobs.pop());
            continue;
          }
          push({ type: "paren", value, output: state.parens ? ")" : "\\)" });
          decrement("parens");
          continue;
        }
        if (value === "[") {
          if (opts.nobracket === true || !remaining().includes("]")) {
            if (opts.nobracket !== true && opts.strictBrackets === true) {
              throw new SyntaxError(syntaxError("closing", "]"));
            }
            value = `\\${value}`;
          } else {
            increment("brackets");
          }
          push({ type: "bracket", value });
          continue;
        }
        if (value === "]") {
          if (opts.nobracket === true || prev && prev.type === "bracket" && prev.value.length === 1) {
            push({ type: "text", value, output: `\\${value}` });
            continue;
          }
          if (state.brackets === 0) {
            if (opts.strictBrackets === true) {
              throw new SyntaxError(syntaxError("opening", "["));
            }
            push({ type: "text", value, output: `\\${value}` });
            continue;
          }
          decrement("brackets");
          const prevValue = prev.value.slice(1);
          if (prev.posix !== true && prevValue[0] === "^" && !prevValue.includes("/")) {
            value = `/${value}`;
          }
          prev.value += value;
          append({ value });
          if (opts.literalBrackets === false || utils.hasRegexChars(prevValue)) {
            continue;
          }
          const escaped = utils.escapeRegex(prev.value);
          state.output = state.output.slice(0, -prev.value.length);
          if (opts.literalBrackets === true) {
            state.output += escaped;
            prev.value = escaped;
            continue;
          }
          prev.value = `(${capture}${escaped}|${prev.value})`;
          state.output += prev.value;
          continue;
        }
        if (value === "{" && opts.nobrace !== true) {
          increment("braces");
          const open = {
            type: "brace",
            value,
            output: "(",
            outputIndex: state.output.length,
            tokensIndex: state.tokens.length
          };
          braces.push(open);
          push(open);
          continue;
        }
        if (value === "}") {
          const brace = braces[braces.length - 1];
          if (opts.nobrace === true || !brace) {
            push({ type: "text", value, output: value });
            continue;
          }
          let output = ")";
          if (brace.dots === true) {
            const arr = tokens.slice();
            const range = [];
            for (let i = arr.length - 1; i >= 0; i--) {
              tokens.pop();
              if (arr[i].type === "brace") {
                break;
              }
              if (arr[i].type !== "dots") {
                range.unshift(arr[i].value);
              }
            }
            output = expandRange(range, opts);
            state.backtrack = true;
          }
          if (brace.comma !== true && brace.dots !== true) {
            const out = state.output.slice(0, brace.outputIndex);
            const toks = state.tokens.slice(brace.tokensIndex);
            brace.value = brace.output = "\\{";
            value = output = "\\}";
            state.output = out;
            for (const t of toks) {
              state.output += t.output || t.value;
            }
          }
          push({ type: "brace", value, output });
          decrement("braces");
          braces.pop();
          continue;
        }
        if (value === "|") {
          if (extglobs.length > 0) {
            extglobs[extglobs.length - 1].conditions++;
          }
          push({ type: "text", value });
          continue;
        }
        if (value === ",") {
          let output = value;
          const brace = braces[braces.length - 1];
          if (brace && stack[stack.length - 1] === "braces") {
            brace.comma = true;
            output = "|";
          }
          push({ type: "comma", value, output });
          continue;
        }
        if (value === "/") {
          if (prev.type === "dot" && state.index === state.start + 1) {
            state.start = state.index + 1;
            state.consumed = "";
            state.output = "";
            tokens.pop();
            prev = bos;
            continue;
          }
          push({ type: "slash", value, output: SLASH_LITERAL });
          continue;
        }
        if (value === ".") {
          if (state.braces > 0 && prev.type === "dot") {
            if (prev.value === ".") prev.output = DOT_LITERAL;
            const brace = braces[braces.length - 1];
            prev.type = "dots";
            prev.output += value;
            prev.value += value;
            brace.dots = true;
            continue;
          }
          if (state.braces + state.parens === 0 && prev.type !== "bos" && prev.type !== "slash") {
            push({ type: "text", value, output: DOT_LITERAL });
            continue;
          }
          push({ type: "dot", value, output: DOT_LITERAL });
          continue;
        }
        if (value === "?") {
          const isGroup = prev && prev.value === "(";
          if (!isGroup && opts.noextglob !== true && peek() === "(" && peek(2) !== "?") {
            extglobOpen("qmark", value);
            continue;
          }
          if (prev && prev.type === "paren") {
            const next = peek();
            let output = value;
            if (prev.value === "(" && !/[!=<:]/.test(next) || next === "<" && !/<([!=]|\w+>)/.test(remaining())) {
              output = `\\${value}`;
            }
            push({ type: "text", value, output });
            continue;
          }
          if (opts.dot !== true && (prev.type === "slash" || prev.type === "bos")) {
            push({ type: "qmark", value, output: QMARK_NO_DOT });
            continue;
          }
          push({ type: "qmark", value, output: QMARK });
          continue;
        }
        if (value === "!") {
          if (opts.noextglob !== true && peek() === "(") {
            if (peek(2) !== "?" || !/[!=<:]/.test(peek(3))) {
              extglobOpen("negate", value);
              continue;
            }
          }
          if (opts.nonegate !== true && state.index === 0) {
            negate();
            continue;
          }
        }
        if (value === "+") {
          if (opts.noextglob !== true && peek() === "(" && peek(2) !== "?") {
            extglobOpen("plus", value);
            continue;
          }
          if (prev && prev.value === "(" || opts.regex === false) {
            push({ type: "plus", value, output: PLUS_LITERAL });
            continue;
          }
          if (prev && (prev.type === "bracket" || prev.type === "paren" || prev.type === "brace") || state.parens > 0) {
            push({ type: "plus", value });
            continue;
          }
          push({ type: "plus", value: PLUS_LITERAL });
          continue;
        }
        if (value === "@") {
          if (opts.noextglob !== true && peek() === "(" && peek(2) !== "?") {
            push({ type: "at", extglob: true, value, output: "" });
            continue;
          }
          push({ type: "text", value });
          continue;
        }
        if (value !== "*") {
          if (value === "$" || value === "^") {
            value = `\\${value}`;
          }
          const match = REGEX_NON_SPECIAL_CHARS.exec(remaining());
          if (match) {
            value += match[0];
            state.index += match[0].length;
          }
          push({ type: "text", value });
          continue;
        }
        if (prev && (prev.type === "globstar" || prev.star === true)) {
          prev.type = "star";
          prev.star = true;
          prev.value += value;
          prev.output = star;
          state.backtrack = true;
          state.globstar = true;
          consume(value);
          continue;
        }
        let rest = remaining();
        if (opts.noextglob !== true && /^\([^?]/.test(rest)) {
          extglobOpen("star", value);
          continue;
        }
        if (prev.type === "star") {
          if (opts.noglobstar === true) {
            consume(value);
            continue;
          }
          const prior = prev.prev;
          const before = prior.prev;
          const isStart = prior.type === "slash" || prior.type === "bos";
          const afterStar = before && (before.type === "star" || before.type === "globstar");
          if (opts.bash === true && (!isStart || rest[0] && rest[0] !== "/")) {
            push({ type: "star", value, output: "" });
            continue;
          }
          const isBrace = state.braces > 0 && (prior.type === "comma" || prior.type === "brace");
          const isExtglob = extglobs.length && (prior.type === "pipe" || prior.type === "paren");
          if (!isStart && prior.type !== "paren" && !isBrace && !isExtglob) {
            push({ type: "star", value, output: "" });
            continue;
          }
          while (rest.slice(0, 3) === "/**") {
            const after = input[state.index + 4];
            if (after && after !== "/") {
              break;
            }
            rest = rest.slice(3);
            consume("/**", 3);
          }
          const isEnd = eos() || state.parens > 0 && rest === ")".repeat(state.parens) && !extglobs.some((extglob) => extglob.type === "negate");
          if (prior.type === "bos" && eos()) {
            prev.type = "globstar";
            prev.value += value;
            prev.output = globstar(opts);
            state.output = prev.output;
            state.globstar = true;
            consume(value);
            continue;
          }
          if (prior.type === "slash" && prior.prev.type !== "bos" && !afterStar && isEnd) {
            state.output = state.output.slice(0, -(prior.output + prev.output).length);
            prior.output = `(?:${prior.output}`;
            prev.type = "globstar";
            prev.output = globstar(opts) + (opts.strictSlashes ? ")" : "|$)");
            prev.value += value;
            state.globstar = true;
            state.output += prior.output + prev.output;
            consume(value);
            continue;
          }
          if (prior.type === "slash" && prior.prev.type !== "bos" && rest[0] === "/") {
            const end = rest[1] !== void 0 ? "|$" : "";
            state.output = state.output.slice(0, -(prior.output + prev.output).length);
            prior.output = `(?:${prior.output}`;
            prev.type = "globstar";
            prev.output = `${globstar(opts)}${SLASH_LITERAL}|${SLASH_LITERAL}${end})`;
            prev.value += value;
            state.output += prior.output + prev.output;
            state.globstar = true;
            consume(value + advance());
            push({ type: "slash", value: "/", output: "" });
            continue;
          }
          if (prior.type === "bos" && rest[0] === "/") {
            prev.type = "globstar";
            prev.value += value;
            prev.output = `(?:^|${SLASH_LITERAL}|${globstar(opts)}${SLASH_LITERAL})`;
            state.output = prev.output;
            state.globstar = true;
            consume(value + advance());
            push({ type: "slash", value: "/", output: "" });
            continue;
          }
          state.output = state.output.slice(0, -prev.output.length);
          prev.type = "globstar";
          prev.output = globstar(opts);
          prev.value += value;
          state.output += prev.output;
          state.globstar = true;
          consume(value);
          continue;
        }
        const token = { type: "star", value, output: star };
        if (opts.bash === true) {
          token.output = ".*?";
          if (prev.type === "bos" || prev.type === "slash") {
            token.output = nodot + token.output;
          }
          push(token);
          continue;
        }
        if (prev && (prev.type === "bracket" || prev.type === "paren") && opts.regex === true) {
          token.output = value;
          push(token);
          continue;
        }
        if (state.index === state.start || prev.type === "slash" || prev.type === "dot") {
          if (prev.type === "dot") {
            state.output += NO_DOT_SLASH;
            prev.output += NO_DOT_SLASH;
          } else if (opts.dot === true) {
            state.output += NO_DOTS_SLASH;
            prev.output += NO_DOTS_SLASH;
          } else {
            state.output += nodot;
            prev.output += nodot;
          }
          if (peek() !== "*") {
            state.output += ONE_CHAR;
            prev.output += ONE_CHAR;
          }
        }
        push(token);
      }
      while (state.brackets > 0) {
        if (opts.strictBrackets === true) throw new SyntaxError(syntaxError("closing", "]"));
        state.output = utils.escapeLast(state.output, "[");
        decrement("brackets");
      }
      while (state.parens > 0) {
        if (opts.strictBrackets === true) throw new SyntaxError(syntaxError("closing", ")"));
        state.output = utils.escapeLast(state.output, "(");
        decrement("parens");
      }
      while (state.braces > 0) {
        if (opts.strictBrackets === true) throw new SyntaxError(syntaxError("closing", "}"));
        state.output = utils.escapeLast(state.output, "{");
        decrement("braces");
      }
      if (opts.strictSlashes !== true && (prev.type === "star" || prev.type === "bracket")) {
        push({ type: "maybe_slash", value: "", output: `${SLASH_LITERAL}?` });
      }
      if (state.backtrack === true) {
        state.output = "";
        for (const token of state.tokens) {
          state.output += token.output != null ? token.output : token.value;
          if (token.suffix) {
            state.output += token.suffix;
          }
        }
      }
      return state;
    };
    parse.fastpaths = (input, options) => {
      const opts = { ...options };
      const max = typeof opts.maxLength === "number" ? Math.min(MAX_LENGTH, opts.maxLength) : MAX_LENGTH;
      const len = input.length;
      if (len > max) {
        throw new SyntaxError(`Input length: ${len}, exceeds maximum allowed length: ${max}`);
      }
      input = REPLACEMENTS[input] || input;
      const {
        DOT_LITERAL,
        SLASH_LITERAL,
        ONE_CHAR,
        DOTS_SLASH,
        NO_DOT,
        NO_DOTS,
        NO_DOTS_SLASH,
        STAR,
        START_ANCHOR
      } = constants.globChars(opts.windows);
      const nodot = opts.dot ? NO_DOTS : NO_DOT;
      const slashDot = opts.dot ? NO_DOTS_SLASH : NO_DOT;
      const capture = opts.capture ? "" : "?:";
      const state = { negated: false, prefix: "" };
      let star = opts.bash === true ? ".*?" : STAR;
      if (opts.capture) {
        star = `(${star})`;
      }
      const globstar = (opts2) => {
        if (opts2.noglobstar === true) return star;
        return `(${capture}(?:(?!${START_ANCHOR}${opts2.dot ? DOTS_SLASH : DOT_LITERAL}).)*?)`;
      };
      const create = (str) => {
        switch (str) {
          case "*":
            return `${nodot}${ONE_CHAR}${star}`;
          case ".*":
            return `${DOT_LITERAL}${ONE_CHAR}${star}`;
          case "*.*":
            return `${nodot}${star}${DOT_LITERAL}${ONE_CHAR}${star}`;
          case "*/*":
            return `${nodot}${star}${SLASH_LITERAL}${ONE_CHAR}${slashDot}${star}`;
          case "**":
            return nodot + globstar(opts);
          case "**/*":
            return `(?:${nodot}${globstar(opts)}${SLASH_LITERAL})?${slashDot}${ONE_CHAR}${star}`;
          case "**/*.*":
            return `(?:${nodot}${globstar(opts)}${SLASH_LITERAL})?${slashDot}${star}${DOT_LITERAL}${ONE_CHAR}${star}`;
          case "**/.*":
            return `(?:${nodot}${globstar(opts)}${SLASH_LITERAL})?${DOT_LITERAL}${ONE_CHAR}${star}`;
          default: {
            const match = /^(.*?)\.(\w+)$/.exec(str);
            if (!match) return;
            const source2 = create(match[1]);
            if (!source2) return;
            return source2 + DOT_LITERAL + match[2];
          }
        }
      };
      const output = utils.removePrefix(input, state);
      let source = create(output);
      if (source && opts.strictSlashes !== true) {
        source += `${SLASH_LITERAL}?`;
      }
      return source;
    };
    module.exports = parse;
  }
});

// node_modules/picomatch/lib/picomatch.js
var require_picomatch = __commonJS({
  "node_modules/picomatch/lib/picomatch.js"(exports, module) {
    "use strict";
    var scan = require_scan();
    var parse = require_parse();
    var utils = require_utils();
    var constants = require_constants();
    var isObject = (val) => val && typeof val === "object" && !Array.isArray(val);
    var picomatch7 = (glob, options, returnState = false) => {
      if (Array.isArray(glob)) {
        const fns = glob.map((input) => picomatch7(input, options, returnState));
        const arrayMatcher = (str) => {
          for (const isMatch of fns) {
            const state2 = isMatch(str);
            if (state2) return state2;
          }
          return false;
        };
        return arrayMatcher;
      }
      const isState = isObject(glob) && glob.tokens && glob.input;
      if (glob === "" || typeof glob !== "string" && !isState) {
        throw new TypeError("Expected pattern to be a non-empty string");
      }
      const opts = options || {};
      const posix = opts.windows;
      const regex = isState ? picomatch7.compileRe(glob, options) : picomatch7.makeRe(glob, options, false, true);
      const state = regex.state;
      delete regex.state;
      let isIgnored = () => false;
      if (opts.ignore) {
        const ignoreOpts = { ...options, ignore: null, onMatch: null, onResult: null };
        isIgnored = picomatch7(opts.ignore, ignoreOpts, returnState);
      }
      const matcher = (input, returnObject = false) => {
        const { isMatch, match, output } = picomatch7.test(input, regex, options, { glob, posix });
        const result = { glob, state, regex, posix, input, output, match, isMatch };
        if (typeof opts.onResult === "function") {
          opts.onResult(result);
        }
        if (isMatch === false) {
          result.isMatch = false;
          return returnObject ? result : false;
        }
        if (isIgnored(input)) {
          if (typeof opts.onIgnore === "function") {
            opts.onIgnore(result);
          }
          result.isMatch = false;
          return returnObject ? result : false;
        }
        if (typeof opts.onMatch === "function") {
          opts.onMatch(result);
        }
        return returnObject ? result : true;
      };
      if (returnState) {
        matcher.state = state;
      }
      return matcher;
    };
    picomatch7.test = (input, regex, options, { glob, posix } = {}) => {
      if (typeof input !== "string") {
        throw new TypeError("Expected input to be a string");
      }
      if (input === "") {
        return { isMatch: false, output: "" };
      }
      const opts = options || {};
      const format = opts.format || (posix ? utils.toPosixSlashes : null);
      let match = input === glob;
      let output = match && format ? format(input) : input;
      if (match === false) {
        output = format ? format(input) : input;
        match = output === glob;
      }
      if (match === false || opts.capture === true) {
        if (opts.matchBase === true || opts.basename === true) {
          match = picomatch7.matchBase(input, regex, options, posix);
        } else {
          match = regex.exec(output);
        }
      }
      return { isMatch: Boolean(match), match, output };
    };
    picomatch7.matchBase = (input, glob, options, posix = options && options.windows) => {
      const regex = glob instanceof RegExp ? glob : picomatch7.makeRe(glob, options);
      return regex.test(utils.basename(input, { windows: posix }));
    };
    picomatch7.isMatch = (str, patterns, options) => picomatch7(patterns, options)(str);
    picomatch7.parse = (pattern, options) => {
      if (Array.isArray(pattern)) return pattern.map((p) => picomatch7.parse(p, options));
      return parse(pattern, { ...options, fastpaths: false });
    };
    picomatch7.scan = (input, options) => scan(input, options);
    picomatch7.compileRe = (state, options, returnOutput = false, returnState = false) => {
      if (returnOutput === true) {
        return state.output;
      }
      const opts = options || {};
      const prepend = opts.contains ? "" : "^";
      const append = opts.contains ? "" : "$";
      let source = `${prepend}(?:${state.output})${append}`;
      if (state && state.negated === true) {
        source = `^(?!${source}).*$`;
      }
      const regex = picomatch7.toRegex(source, options);
      if (returnState === true) {
        regex.state = state;
      }
      return regex;
    };
    picomatch7.makeRe = (input, options = {}, returnOutput = false, returnState = false) => {
      if (!input || typeof input !== "string") {
        throw new TypeError("Expected a non-empty string");
      }
      let parsed = { negated: false, fastpaths: true };
      if (options.fastpaths !== false && (input[0] === "." || input[0] === "*")) {
        parsed.output = parse.fastpaths(input, options);
      }
      if (!parsed.output) {
        parsed = parse(input, options);
      }
      return picomatch7.compileRe(parsed, options, returnOutput, returnState);
    };
    picomatch7.toRegex = (source, options) => {
      try {
        const opts = options || {};
        return new RegExp(source, opts.flags || (opts.nocase ? "i" : ""));
      } catch (err) {
        if (options && options.debug === true) throw err;
        return /$^/;
      }
    };
    picomatch7.constants = constants;
    module.exports = picomatch7;
  }
});

// node_modules/picomatch/index.js
var require_picomatch2 = __commonJS({
  "node_modules/picomatch/index.js"(exports, module) {
    "use strict";
    var pico = require_picomatch();
    var utils = require_utils();
    function picomatch7(glob, options, returnState = false) {
      if (options && (options.windows === null || options.windows === void 0)) {
        options = { ...options, windows: utils.isWindows() };
      }
      return pico(glob, options, returnState);
    }
    Object.assign(picomatch7, pico);
    module.exports = picomatch7;
  }
});

// node_modules/yaml/dist/nodes/identity.js
var require_identity = __commonJS({
  "node_modules/yaml/dist/nodes/identity.js"(exports) {
    "use strict";
    var ALIAS = Symbol.for("yaml.alias");
    var DOC = Symbol.for("yaml.document");
    var MAP = Symbol.for("yaml.map");
    var PAIR = Symbol.for("yaml.pair");
    var SCALAR = Symbol.for("yaml.scalar");
    var SEQ = Symbol.for("yaml.seq");
    var NODE_TYPE = Symbol.for("yaml.node.type");
    var isAlias = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === ALIAS;
    var isDocument = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === DOC;
    var isMap4 = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === MAP;
    var isPair = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === PAIR;
    var isScalar4 = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SCALAR;
    var isSeq3 = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SEQ;
    function isCollection(node) {
      if (node && typeof node === "object")
        switch (node[NODE_TYPE]) {
          case MAP:
          case SEQ:
            return true;
        }
      return false;
    }
    function isNode(node) {
      if (node && typeof node === "object")
        switch (node[NODE_TYPE]) {
          case ALIAS:
          case MAP:
          case SCALAR:
          case SEQ:
            return true;
        }
      return false;
    }
    var hasAnchor = (node) => (isScalar4(node) || isCollection(node)) && !!node.anchor;
    exports.ALIAS = ALIAS;
    exports.DOC = DOC;
    exports.MAP = MAP;
    exports.NODE_TYPE = NODE_TYPE;
    exports.PAIR = PAIR;
    exports.SCALAR = SCALAR;
    exports.SEQ = SEQ;
    exports.hasAnchor = hasAnchor;
    exports.isAlias = isAlias;
    exports.isCollection = isCollection;
    exports.isDocument = isDocument;
    exports.isMap = isMap4;
    exports.isNode = isNode;
    exports.isPair = isPair;
    exports.isScalar = isScalar4;
    exports.isSeq = isSeq3;
  }
});

// node_modules/yaml/dist/visit.js
var require_visit = __commonJS({
  "node_modules/yaml/dist/visit.js"(exports) {
    "use strict";
    var identity = require_identity();
    var BREAK = Symbol("break visit");
    var SKIP = Symbol("skip children");
    var REMOVE = Symbol("remove node");
    function visit(node, visitor) {
      const visitor_ = initVisitor(visitor);
      if (identity.isDocument(node)) {
        const cd = visit_(null, node.contents, visitor_, Object.freeze([node]));
        if (cd === REMOVE)
          node.contents = null;
      } else
        visit_(null, node, visitor_, Object.freeze([]));
    }
    visit.BREAK = BREAK;
    visit.SKIP = SKIP;
    visit.REMOVE = REMOVE;
    function visit_(key, node, visitor, path) {
      const ctrl = callVisitor(key, node, visitor, path);
      if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
        replaceNode(key, path, ctrl);
        return visit_(key, ctrl, visitor, path);
      }
      if (typeof ctrl !== "symbol") {
        if (identity.isCollection(node)) {
          path = Object.freeze(path.concat(node));
          for (let i = 0; i < node.items.length; ++i) {
            const ci = visit_(i, node.items[i], visitor, path);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              node.items.splice(i, 1);
              i -= 1;
            }
          }
        } else if (identity.isPair(node)) {
          path = Object.freeze(path.concat(node));
          const ck = visit_("key", node.key, visitor, path);
          if (ck === BREAK)
            return BREAK;
          else if (ck === REMOVE)
            node.key = null;
          const cv = visit_("value", node.value, visitor, path);
          if (cv === BREAK)
            return BREAK;
          else if (cv === REMOVE)
            node.value = null;
        }
      }
      return ctrl;
    }
    async function visitAsync(node, visitor) {
      const visitor_ = initVisitor(visitor);
      if (identity.isDocument(node)) {
        const cd = await visitAsync_(null, node.contents, visitor_, Object.freeze([node]));
        if (cd === REMOVE)
          node.contents = null;
      } else
        await visitAsync_(null, node, visitor_, Object.freeze([]));
    }
    visitAsync.BREAK = BREAK;
    visitAsync.SKIP = SKIP;
    visitAsync.REMOVE = REMOVE;
    async function visitAsync_(key, node, visitor, path) {
      const ctrl = await callVisitor(key, node, visitor, path);
      if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
        replaceNode(key, path, ctrl);
        return visitAsync_(key, ctrl, visitor, path);
      }
      if (typeof ctrl !== "symbol") {
        if (identity.isCollection(node)) {
          path = Object.freeze(path.concat(node));
          for (let i = 0; i < node.items.length; ++i) {
            const ci = await visitAsync_(i, node.items[i], visitor, path);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              node.items.splice(i, 1);
              i -= 1;
            }
          }
        } else if (identity.isPair(node)) {
          path = Object.freeze(path.concat(node));
          const ck = await visitAsync_("key", node.key, visitor, path);
          if (ck === BREAK)
            return BREAK;
          else if (ck === REMOVE)
            node.key = null;
          const cv = await visitAsync_("value", node.value, visitor, path);
          if (cv === BREAK)
            return BREAK;
          else if (cv === REMOVE)
            node.value = null;
        }
      }
      return ctrl;
    }
    function initVisitor(visitor) {
      if (typeof visitor === "object" && (visitor.Collection || visitor.Node || visitor.Value)) {
        return Object.assign({
          Alias: visitor.Node,
          Map: visitor.Node,
          Scalar: visitor.Node,
          Seq: visitor.Node
        }, visitor.Value && {
          Map: visitor.Value,
          Scalar: visitor.Value,
          Seq: visitor.Value
        }, visitor.Collection && {
          Map: visitor.Collection,
          Seq: visitor.Collection
        }, visitor);
      }
      return visitor;
    }
    function callVisitor(key, node, visitor, path) {
      if (typeof visitor === "function")
        return visitor(key, node, path);
      if (identity.isMap(node))
        return visitor.Map?.(key, node, path);
      if (identity.isSeq(node))
        return visitor.Seq?.(key, node, path);
      if (identity.isPair(node))
        return visitor.Pair?.(key, node, path);
      if (identity.isScalar(node))
        return visitor.Scalar?.(key, node, path);
      if (identity.isAlias(node))
        return visitor.Alias?.(key, node, path);
      return void 0;
    }
    function replaceNode(key, path, node) {
      const parent = path[path.length - 1];
      if (identity.isCollection(parent)) {
        parent.items[key] = node;
      } else if (identity.isPair(parent)) {
        if (key === "key")
          parent.key = node;
        else
          parent.value = node;
      } else if (identity.isDocument(parent)) {
        parent.contents = node;
      } else {
        const pt = identity.isAlias(parent) ? "alias" : "scalar";
        throw new Error(`Cannot replace node with ${pt} parent`);
      }
    }
    exports.visit = visit;
    exports.visitAsync = visitAsync;
  }
});

// node_modules/yaml/dist/doc/directives.js
var require_directives = __commonJS({
  "node_modules/yaml/dist/doc/directives.js"(exports) {
    "use strict";
    var identity = require_identity();
    var visit = require_visit();
    var escapeChars = {
      "!": "%21",
      ",": "%2C",
      "[": "%5B",
      "]": "%5D",
      "{": "%7B",
      "}": "%7D"
    };
    var escapeTagName = (tn) => tn.replace(/[!,[\]{}]/g, (ch) => escapeChars[ch]);
    var Directives = class _Directives {
      constructor(yaml, tags) {
        this.docStart = null;
        this.docEnd = false;
        this.yaml = Object.assign({}, _Directives.defaultYaml, yaml);
        this.tags = Object.assign({}, _Directives.defaultTags, tags);
      }
      clone() {
        const copy = new _Directives(this.yaml, this.tags);
        copy.docStart = this.docStart;
        return copy;
      }
      /**
       * During parsing, get a Directives instance for the current document and
       * update the stream state according to the current version's spec.
       */
      atDocument() {
        const res = new _Directives(this.yaml, this.tags);
        switch (this.yaml.version) {
          case "1.1":
            this.atNextDocument = true;
            break;
          case "1.2":
            this.atNextDocument = false;
            this.yaml = {
              explicit: _Directives.defaultYaml.explicit,
              version: "1.2"
            };
            this.tags = Object.assign({}, _Directives.defaultTags);
            break;
        }
        return res;
      }
      /**
       * @param onError - May be called even if the action was successful
       * @returns `true` on success
       */
      add(line, onError) {
        if (this.atNextDocument) {
          this.yaml = { explicit: _Directives.defaultYaml.explicit, version: "1.1" };
          this.tags = Object.assign({}, _Directives.defaultTags);
          this.atNextDocument = false;
        }
        const parts = line.trim().split(/[ \t]+/);
        const name = parts.shift();
        switch (name) {
          case "%TAG": {
            if (parts.length !== 2) {
              onError(0, "%TAG directive should contain exactly two parts");
              if (parts.length < 2)
                return false;
            }
            const [handle, prefix] = parts;
            this.tags[handle] = prefix;
            return true;
          }
          case "%YAML": {
            this.yaml.explicit = true;
            if (parts.length !== 1) {
              onError(0, "%YAML directive should contain exactly one part");
              return false;
            }
            const [version] = parts;
            if (version === "1.1" || version === "1.2") {
              this.yaml.version = version;
              return true;
            } else {
              const isValid = /^\d+\.\d+$/.test(version);
              onError(6, `Unsupported YAML version ${version}`, isValid);
              return false;
            }
          }
          default:
            onError(0, `Unknown directive ${name}`, true);
            return false;
        }
      }
      /**
       * Resolves a tag, matching handles to those defined in %TAG directives.
       *
       * @returns Resolved tag, which may also be the non-specific tag `'!'` or a
       *   `'!local'` tag, or `null` if unresolvable.
       */
      tagName(source, onError) {
        if (source === "!")
          return "!";
        if (source[0] !== "!") {
          onError(`Not a valid tag: ${source}`);
          return null;
        }
        if (source[1] === "<") {
          const verbatim = source.slice(2, -1);
          if (verbatim === "!" || verbatim === "!!") {
            onError(`Verbatim tags aren't resolved, so ${source} is invalid.`);
            return null;
          }
          if (source[source.length - 1] !== ">")
            onError("Verbatim tags must end with a >");
          return verbatim;
        }
        const [, handle, suffix] = source.match(/^(.*!)([^!]*)$/s);
        if (!suffix)
          onError(`The ${source} tag has no suffix`);
        const prefix = this.tags[handle];
        if (prefix) {
          try {
            return prefix + decodeURIComponent(suffix);
          } catch (error) {
            onError(String(error));
            return null;
          }
        }
        if (handle === "!")
          return source;
        onError(`Could not resolve tag: ${source}`);
        return null;
      }
      /**
       * Given a fully resolved tag, returns its printable string form,
       * taking into account current tag prefixes and defaults.
       */
      tagString(tag) {
        for (const [handle, prefix] of Object.entries(this.tags)) {
          if (tag.startsWith(prefix))
            return handle + escapeTagName(tag.substring(prefix.length));
        }
        return tag[0] === "!" ? tag : `!<${tag}>`;
      }
      toString(doc) {
        const lines = this.yaml.explicit ? [`%YAML ${this.yaml.version || "1.2"}`] : [];
        const tagEntries = Object.entries(this.tags);
        let tagNames;
        if (doc && tagEntries.length > 0 && identity.isNode(doc.contents)) {
          const tags = {};
          visit.visit(doc.contents, (_key, node) => {
            if (identity.isNode(node) && node.tag)
              tags[node.tag] = true;
          });
          tagNames = Object.keys(tags);
        } else
          tagNames = [];
        for (const [handle, prefix] of tagEntries) {
          if (handle === "!!" && prefix === "tag:yaml.org,2002:")
            continue;
          if (!doc || tagNames.some((tn) => tn.startsWith(prefix)))
            lines.push(`%TAG ${handle} ${prefix}`);
        }
        return lines.join("\n");
      }
    };
    Directives.defaultYaml = { explicit: false, version: "1.2" };
    Directives.defaultTags = { "!!": "tag:yaml.org,2002:" };
    exports.Directives = Directives;
  }
});

// node_modules/yaml/dist/doc/anchors.js
var require_anchors = __commonJS({
  "node_modules/yaml/dist/doc/anchors.js"(exports) {
    "use strict";
    var identity = require_identity();
    var visit = require_visit();
    function anchorIsValid(anchor) {
      if (/[\x00-\x19\s,[\]{}]/.test(anchor)) {
        const sa = JSON.stringify(anchor);
        const msg = `Anchor must not contain whitespace or control characters: ${sa}`;
        throw new Error(msg);
      }
      return true;
    }
    function anchorNames(root) {
      const anchors = /* @__PURE__ */ new Set();
      visit.visit(root, {
        Value(_key, node) {
          if (node.anchor)
            anchors.add(node.anchor);
        }
      });
      return anchors;
    }
    function findNewAnchor(prefix, exclude) {
      for (let i = 1; true; ++i) {
        const name = `${prefix}${i}`;
        if (!exclude.has(name))
          return name;
      }
    }
    function createNodeAnchors(doc, prefix) {
      const aliasObjects = [];
      const sourceObjects = /* @__PURE__ */ new Map();
      let prevAnchors = null;
      return {
        onAnchor: (source) => {
          aliasObjects.push(source);
          prevAnchors ?? (prevAnchors = anchorNames(doc));
          const anchor = findNewAnchor(prefix, prevAnchors);
          prevAnchors.add(anchor);
          return anchor;
        },
        /**
         * With circular references, the source node is only resolved after all
         * of its child nodes are. This is why anchors are set only after all of
         * the nodes have been created.
         */
        setAnchors: () => {
          for (const source of aliasObjects) {
            const ref = sourceObjects.get(source);
            if (typeof ref === "object" && ref.anchor && (identity.isScalar(ref.node) || identity.isCollection(ref.node))) {
              ref.node.anchor = ref.anchor;
            } else {
              const error = new Error("Failed to resolve repeated object (this should not happen)");
              error.source = source;
              throw error;
            }
          }
        },
        sourceObjects
      };
    }
    exports.anchorIsValid = anchorIsValid;
    exports.anchorNames = anchorNames;
    exports.createNodeAnchors = createNodeAnchors;
    exports.findNewAnchor = findNewAnchor;
  }
});

// node_modules/yaml/dist/doc/applyReviver.js
var require_applyReviver = __commonJS({
  "node_modules/yaml/dist/doc/applyReviver.js"(exports) {
    "use strict";
    function applyReviver(reviver, obj, key, val) {
      if (val && typeof val === "object") {
        if (Array.isArray(val)) {
          for (let i = 0, len = val.length; i < len; ++i) {
            const v0 = val[i];
            const v1 = applyReviver(reviver, val, String(i), v0);
            if (v1 === void 0)
              delete val[i];
            else if (v1 !== v0)
              val[i] = v1;
          }
        } else if (val instanceof Map) {
          for (const k of Array.from(val.keys())) {
            const v0 = val.get(k);
            const v1 = applyReviver(reviver, val, k, v0);
            if (v1 === void 0)
              val.delete(k);
            else if (v1 !== v0)
              val.set(k, v1);
          }
        } else if (val instanceof Set) {
          for (const v0 of Array.from(val)) {
            const v1 = applyReviver(reviver, val, v0, v0);
            if (v1 === void 0)
              val.delete(v0);
            else if (v1 !== v0) {
              val.delete(v0);
              val.add(v1);
            }
          }
        } else {
          for (const [k, v0] of Object.entries(val)) {
            const v1 = applyReviver(reviver, val, k, v0);
            if (v1 === void 0)
              delete val[k];
            else if (v1 !== v0)
              val[k] = v1;
          }
        }
      }
      return reviver.call(obj, key, val);
    }
    exports.applyReviver = applyReviver;
  }
});

// node_modules/yaml/dist/nodes/toJS.js
var require_toJS = __commonJS({
  "node_modules/yaml/dist/nodes/toJS.js"(exports) {
    "use strict";
    var identity = require_identity();
    function toJS(value, arg, ctx) {
      if (Array.isArray(value))
        return value.map((v, i) => toJS(v, String(i), ctx));
      if (value && typeof value.toJSON === "function") {
        if (!ctx || !identity.hasAnchor(value))
          return value.toJSON(arg, ctx);
        const data = { aliasCount: 0, count: 1, res: void 0 };
        ctx.anchors.set(value, data);
        ctx.onCreate = (res2) => {
          data.res = res2;
          delete ctx.onCreate;
        };
        const res = value.toJSON(arg, ctx);
        if (ctx.onCreate)
          ctx.onCreate(res);
        return res;
      }
      if (typeof value === "bigint" && !ctx?.keep)
        return Number(value);
      return value;
    }
    exports.toJS = toJS;
  }
});

// node_modules/yaml/dist/nodes/Node.js
var require_Node = __commonJS({
  "node_modules/yaml/dist/nodes/Node.js"(exports) {
    "use strict";
    var applyReviver = require_applyReviver();
    var identity = require_identity();
    var toJS = require_toJS();
    var NodeBase = class {
      constructor(type) {
        Object.defineProperty(this, identity.NODE_TYPE, { value: type });
      }
      /** Create a copy of this node.  */
      clone() {
        const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /** A plain JavaScript representation of this node. */
      toJS(doc, { mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
        if (!identity.isDocument(doc))
          throw new TypeError("A document argument is required");
        const ctx = {
          anchors: /* @__PURE__ */ new Map(),
          doc,
          keep: true,
          mapAsMap: mapAsMap === true,
          mapKeyWarned: false,
          maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
        };
        const res = toJS.toJS(this, "", ctx);
        if (typeof onAnchor === "function")
          for (const { count, res: res2 } of ctx.anchors.values())
            onAnchor(res2, count);
        return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
      }
    };
    exports.NodeBase = NodeBase;
  }
});

// node_modules/yaml/dist/nodes/Alias.js
var require_Alias = __commonJS({
  "node_modules/yaml/dist/nodes/Alias.js"(exports) {
    "use strict";
    var anchors = require_anchors();
    var visit = require_visit();
    var identity = require_identity();
    var Node = require_Node();
    var toJS = require_toJS();
    var Alias = class extends Node.NodeBase {
      constructor(source) {
        super(identity.ALIAS);
        this.source = source;
        Object.defineProperty(this, "tag", {
          set() {
            throw new Error("Alias nodes cannot have tags");
          }
        });
      }
      /**
       * Resolve the value of this alias within `doc`, finding the last
       * instance of the `source` anchor before this node.
       */
      resolve(doc, ctx) {
        if (ctx?.maxAliasCount === 0)
          throw new ReferenceError("Alias resolution is disabled");
        let nodes;
        if (ctx?.aliasResolveCache) {
          nodes = ctx.aliasResolveCache;
        } else {
          nodes = [];
          visit.visit(doc, {
            Node: (_key, node) => {
              if (identity.isAlias(node) || identity.hasAnchor(node))
                nodes.push(node);
            }
          });
          if (ctx)
            ctx.aliasResolveCache = nodes;
        }
        let found = void 0;
        for (const node of nodes) {
          if (node === this)
            break;
          if (node.anchor === this.source)
            found = node;
        }
        if (found && ctx) {
          const { anchors: anchors2, doc: doc2, maxAliasCount } = ctx;
          let data = anchors2.get(found);
          if (!data) {
            toJS.toJS(found, null, ctx);
            data = anchors2.get(found);
          }
          if (data?.res === void 0) {
            const msg = "This should not happen: Alias anchor was not resolved?";
            throw new ReferenceError(msg);
          }
          if (maxAliasCount >= 0) {
            data.count += 1;
            if (data.aliasCount === 0)
              data.aliasCount = getAliasCount(doc2, found, anchors2);
            if (data.count * data.aliasCount > maxAliasCount) {
              const msg = "Excessive alias count indicates a resource exhaustion attack";
              throw new ReferenceError(msg);
            }
          }
        }
        return found;
      }
      toJSON(_arg, ctx) {
        if (!ctx)
          return { source: this.source };
        const source = this.resolve(ctx.doc, ctx);
        if (!source) {
          const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
          throw new ReferenceError(msg);
        }
        return ctx.anchors.get(source).res;
      }
      toString(ctx, _onComment, _onChompKeep) {
        const src = `*${this.source}`;
        if (ctx) {
          anchors.anchorIsValid(this.source);
          if (ctx.options.verifyAliasOrder && !ctx.anchors.has(this.source)) {
            const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
            throw new Error(msg);
          }
          if (ctx.implicitKey)
            return `${src} `;
        }
        return src;
      }
    };
    function getAliasCount(doc, node, anchors2) {
      if (identity.isAlias(node)) {
        const source = node.resolve(doc);
        const anchor = anchors2 && source && anchors2.get(source);
        return anchor ? anchor.count * anchor.aliasCount : 0;
      } else if (identity.isCollection(node)) {
        let count = 0;
        for (const item of node.items) {
          const c = getAliasCount(doc, item, anchors2);
          if (c > count)
            count = c;
        }
        return count;
      } else if (identity.isPair(node)) {
        const kc = getAliasCount(doc, node.key, anchors2);
        const vc = getAliasCount(doc, node.value, anchors2);
        return Math.max(kc, vc);
      }
      return 1;
    }
    exports.Alias = Alias;
  }
});

// node_modules/yaml/dist/nodes/Scalar.js
var require_Scalar = __commonJS({
  "node_modules/yaml/dist/nodes/Scalar.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Node = require_Node();
    var toJS = require_toJS();
    var isScalarValue = (value) => !value || typeof value !== "function" && typeof value !== "object";
    var Scalar = class extends Node.NodeBase {
      constructor(value) {
        super(identity.SCALAR);
        this.value = value;
      }
      toJSON(arg, ctx) {
        return ctx?.keep ? this.value : toJS.toJS(this.value, arg, ctx);
      }
      toString() {
        return String(this.value);
      }
    };
    Scalar.BLOCK_FOLDED = "BLOCK_FOLDED";
    Scalar.BLOCK_LITERAL = "BLOCK_LITERAL";
    Scalar.PLAIN = "PLAIN";
    Scalar.QUOTE_DOUBLE = "QUOTE_DOUBLE";
    Scalar.QUOTE_SINGLE = "QUOTE_SINGLE";
    exports.Scalar = Scalar;
    exports.isScalarValue = isScalarValue;
  }
});

// node_modules/yaml/dist/doc/createNode.js
var require_createNode = __commonJS({
  "node_modules/yaml/dist/doc/createNode.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var identity = require_identity();
    var Scalar = require_Scalar();
    var defaultTagPrefix = "tag:yaml.org,2002:";
    function findTagObject(value, tagName, tags) {
      if (tagName) {
        const match = tags.filter((t) => t.tag === tagName);
        const tagObj = match.find((t) => !t.format) ?? match[0];
        if (!tagObj)
          throw new Error(`Tag ${tagName} not found`);
        return tagObj;
      }
      return tags.find((t) => t.identify?.(value) && !t.format);
    }
    function createNode(value, tagName, ctx) {
      if (identity.isDocument(value))
        value = value.contents;
      if (identity.isNode(value))
        return value;
      if (identity.isPair(value)) {
        const map = ctx.schema[identity.MAP].createNode?.(ctx.schema, null, ctx);
        map.items.push(value);
        return map;
      }
      if (value instanceof String || value instanceof Number || value instanceof Boolean || typeof BigInt !== "undefined" && value instanceof BigInt) {
        value = value.valueOf();
      }
      const { aliasDuplicateObjects, onAnchor, onTagObj, schema, sourceObjects } = ctx;
      let ref = void 0;
      if (aliasDuplicateObjects && value && typeof value === "object") {
        ref = sourceObjects.get(value);
        if (ref) {
          ref.anchor ?? (ref.anchor = onAnchor(value));
          return new Alias.Alias(ref.anchor);
        } else {
          ref = { anchor: null, node: null };
          sourceObjects.set(value, ref);
        }
      }
      if (tagName?.startsWith("!!"))
        tagName = defaultTagPrefix + tagName.slice(2);
      let tagObj = findTagObject(value, tagName, schema.tags);
      if (!tagObj) {
        if (value && typeof value.toJSON === "function") {
          value = value.toJSON();
        }
        if (!value || typeof value !== "object") {
          const node2 = new Scalar.Scalar(value);
          if (ref)
            ref.node = node2;
          return node2;
        }
        tagObj = value instanceof Map ? schema[identity.MAP] : Symbol.iterator in Object(value) ? schema[identity.SEQ] : schema[identity.MAP];
      }
      if (onTagObj) {
        onTagObj(tagObj);
        delete ctx.onTagObj;
      }
      const node = tagObj?.createNode ? tagObj.createNode(ctx.schema, value, ctx) : typeof tagObj?.nodeClass?.from === "function" ? tagObj.nodeClass.from(ctx.schema, value, ctx) : new Scalar.Scalar(value);
      if (tagName)
        node.tag = tagName;
      else if (!tagObj.default)
        node.tag = tagObj.tag;
      if (ref)
        ref.node = node;
      return node;
    }
    exports.createNode = createNode;
  }
});

// node_modules/yaml/dist/nodes/Collection.js
var require_Collection = __commonJS({
  "node_modules/yaml/dist/nodes/Collection.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var identity = require_identity();
    var Node = require_Node();
    function collectionFromPath(schema, path, value) {
      let v = value;
      for (let i = path.length - 1; i >= 0; --i) {
        const k = path[i];
        if (typeof k === "number" && Number.isInteger(k) && k >= 0) {
          const a = [];
          a[k] = v;
          v = a;
        } else {
          v = /* @__PURE__ */ new Map([[k, v]]);
        }
      }
      return createNode.createNode(v, void 0, {
        aliasDuplicateObjects: false,
        keepUndefined: false,
        onAnchor: () => {
          throw new Error("This should not happen, please report a bug.");
        },
        schema,
        sourceObjects: /* @__PURE__ */ new Map()
      });
    }
    var isEmptyPath = (path) => path == null || typeof path === "object" && !!path[Symbol.iterator]().next().done;
    var Collection = class extends Node.NodeBase {
      constructor(type, schema) {
        super(type);
        Object.defineProperty(this, "schema", {
          value: schema,
          configurable: true,
          enumerable: false,
          writable: true
        });
      }
      /**
       * Create a copy of this collection.
       *
       * @param schema - If defined, overwrites the original's schema
       */
      clone(schema) {
        const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
        if (schema)
          copy.schema = schema;
        copy.items = copy.items.map((it) => identity.isNode(it) || identity.isPair(it) ? it.clone(schema) : it);
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /**
       * Adds a value to the collection. For `!!map` and `!!omap` the value must
       * be a Pair instance or a `{ key, value }` object, which may not have a key
       * that already exists in the map.
       */
      addIn(path, value) {
        if (isEmptyPath(path))
          this.add(value);
        else {
          const [key, ...rest] = path;
          const node = this.get(key, true);
          if (identity.isCollection(node))
            node.addIn(rest, value);
          else if (node === void 0 && this.schema)
            this.set(key, collectionFromPath(this.schema, rest, value));
          else
            throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
        }
      }
      /**
       * Removes a value from the collection.
       * @returns `true` if the item was found and removed.
       */
      deleteIn(path) {
        const [key, ...rest] = path;
        if (rest.length === 0)
          return this.delete(key);
        const node = this.get(key, true);
        if (identity.isCollection(node))
          return node.deleteIn(rest);
        else
          throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
      }
      /**
       * Returns item at `key`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      getIn(path, keepScalar) {
        const [key, ...rest] = path;
        const node = this.get(key, true);
        if (rest.length === 0)
          return !keepScalar && identity.isScalar(node) ? node.value : node;
        else
          return identity.isCollection(node) ? node.getIn(rest, keepScalar) : void 0;
      }
      hasAllNullValues(allowScalar) {
        return this.items.every((node) => {
          if (!identity.isPair(node))
            return false;
          const n = node.value;
          return n == null || allowScalar && identity.isScalar(n) && n.value == null && !n.commentBefore && !n.comment && !n.tag;
        });
      }
      /**
       * Checks if the collection includes a value with the key `key`.
       */
      hasIn(path) {
        const [key, ...rest] = path;
        if (rest.length === 0)
          return this.has(key);
        const node = this.get(key, true);
        return identity.isCollection(node) ? node.hasIn(rest) : false;
      }
      /**
       * Sets a value in this collection. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      setIn(path, value) {
        const [key, ...rest] = path;
        if (rest.length === 0) {
          this.set(key, value);
        } else {
          const node = this.get(key, true);
          if (identity.isCollection(node))
            node.setIn(rest, value);
          else if (node === void 0 && this.schema)
            this.set(key, collectionFromPath(this.schema, rest, value));
          else
            throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
        }
      }
    };
    exports.Collection = Collection;
    exports.collectionFromPath = collectionFromPath;
    exports.isEmptyPath = isEmptyPath;
  }
});

// node_modules/yaml/dist/stringify/stringifyComment.js
var require_stringifyComment = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyComment.js"(exports) {
    "use strict";
    var stringifyComment = (str) => str.replace(/^(?!$)(?: $)?/gm, "#");
    function indentComment(comment, indent) {
      if (/^\n+$/.test(comment))
        return comment.substring(1);
      return indent ? comment.replace(/^(?! *$)/gm, indent) : comment;
    }
    var lineComment = (str, indent, comment) => str.endsWith("\n") ? indentComment(comment, indent) : comment.includes("\n") ? "\n" + indentComment(comment, indent) : (str.endsWith(" ") ? "" : " ") + comment;
    exports.indentComment = indentComment;
    exports.lineComment = lineComment;
    exports.stringifyComment = stringifyComment;
  }
});

// node_modules/yaml/dist/stringify/foldFlowLines.js
var require_foldFlowLines = __commonJS({
  "node_modules/yaml/dist/stringify/foldFlowLines.js"(exports) {
    "use strict";
    var FOLD_FLOW = "flow";
    var FOLD_BLOCK = "block";
    var FOLD_QUOTED = "quoted";
    function foldFlowLines(text, indent, mode = "flow", { indentAtStart, lineWidth = 80, minContentWidth = 20, onFold, onOverflow } = {}) {
      if (!lineWidth || lineWidth < 0)
        return text;
      if (lineWidth < minContentWidth)
        minContentWidth = 0;
      const endStep = Math.max(1 + minContentWidth, 1 + lineWidth - indent.length);
      if (text.length <= endStep)
        return text;
      const folds = [];
      const escapedFolds = {};
      let end = lineWidth - indent.length;
      if (typeof indentAtStart === "number") {
        if (indentAtStart > lineWidth - Math.max(2, minContentWidth))
          folds.push(0);
        else
          end = lineWidth - indentAtStart;
      }
      let split = void 0;
      let prev = void 0;
      let overflow = false;
      let i = -1;
      let escStart = -1;
      let escEnd = -1;
      if (mode === FOLD_BLOCK) {
        i = consumeMoreIndentedLines(text, i, indent.length);
        if (i !== -1)
          end = i + endStep;
      }
      for (let ch; ch = text[i += 1]; ) {
        if (mode === FOLD_QUOTED && ch === "\\") {
          escStart = i;
          switch (text[i + 1]) {
            case "x":
              i += 3;
              break;
            case "u":
              i += 5;
              break;
            case "U":
              i += 9;
              break;
            default:
              i += 1;
          }
          escEnd = i;
        }
        if (ch === "\n") {
          if (mode === FOLD_BLOCK)
            i = consumeMoreIndentedLines(text, i, indent.length);
          end = i + indent.length + endStep;
          split = void 0;
        } else {
          if (ch === " " && prev && prev !== " " && prev !== "\n" && prev !== "	") {
            const next = text[i + 1];
            if (next && next !== " " && next !== "\n" && next !== "	")
              split = i;
          }
          if (i >= end) {
            if (split) {
              folds.push(split);
              end = split + endStep;
              split = void 0;
            } else if (mode === FOLD_QUOTED) {
              while (prev === " " || prev === "	") {
                prev = ch;
                ch = text[i += 1];
                overflow = true;
              }
              const j = i > escEnd + 1 ? i - 2 : escStart - 1;
              if (escapedFolds[j])
                return text;
              folds.push(j);
              escapedFolds[j] = true;
              end = j + endStep;
              split = void 0;
            } else {
              overflow = true;
            }
          }
        }
        prev = ch;
      }
      if (overflow && onOverflow)
        onOverflow();
      if (folds.length === 0)
        return text;
      if (onFold)
        onFold();
      let res = text.slice(0, folds[0]);
      for (let i2 = 0; i2 < folds.length; ++i2) {
        const fold = folds[i2];
        const end2 = folds[i2 + 1] || text.length;
        if (fold === 0)
          res = `
${indent}${text.slice(0, end2)}`;
        else {
          if (mode === FOLD_QUOTED && escapedFolds[fold])
            res += `${text[fold]}\\`;
          res += `
${indent}${text.slice(fold + 1, end2)}`;
        }
      }
      return res;
    }
    function consumeMoreIndentedLines(text, i, indent) {
      let end = i;
      let start = i + 1;
      let ch = text[start];
      while (ch === " " || ch === "	") {
        if (i < start + indent) {
          ch = text[++i];
        } else {
          do {
            ch = text[++i];
          } while (ch && ch !== "\n");
          end = i;
          start = i + 1;
          ch = text[start];
        }
      }
      return end;
    }
    exports.FOLD_BLOCK = FOLD_BLOCK;
    exports.FOLD_FLOW = FOLD_FLOW;
    exports.FOLD_QUOTED = FOLD_QUOTED;
    exports.foldFlowLines = foldFlowLines;
  }
});

// node_modules/yaml/dist/stringify/stringifyString.js
var require_stringifyString = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyString.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var foldFlowLines = require_foldFlowLines();
    var getFoldOptions = (ctx, isBlock) => ({
      indentAtStart: isBlock ? ctx.indent.length : ctx.indentAtStart,
      lineWidth: ctx.options.lineWidth,
      minContentWidth: ctx.options.minContentWidth
    });
    var containsDocumentMarker = (str) => /^(%|---|\.\.\.)/m.test(str);
    function lineLengthOverLimit(str, lineWidth, indentLength) {
      if (!lineWidth || lineWidth < 0)
        return false;
      const limit = lineWidth - indentLength;
      const strLen = str.length;
      if (strLen <= limit)
        return false;
      for (let i = 0, start = 0; i < strLen; ++i) {
        if (str[i] === "\n") {
          if (i - start > limit)
            return true;
          start = i + 1;
          if (strLen - start <= limit)
            return false;
        }
      }
      return true;
    }
    function doubleQuotedString(value, ctx) {
      const json = JSON.stringify(value);
      if (ctx.options.doubleQuotedAsJSON)
        return json;
      const { implicitKey } = ctx;
      const minMultiLineLength = ctx.options.doubleQuotedMinMultiLineLength;
      const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
      let str = "";
      let start = 0;
      for (let i = 0, ch = json[i]; ch; ch = json[++i]) {
        if (ch === " " && json[i + 1] === "\\" && json[i + 2] === "n") {
          str += json.slice(start, i) + "\\ ";
          i += 1;
          start = i;
          ch = "\\";
        }
        if (ch === "\\")
          switch (json[i + 1]) {
            case "u":
              {
                str += json.slice(start, i);
                const code = json.substr(i + 2, 4);
                switch (code) {
                  case "0000":
                    str += "\\0";
                    break;
                  case "0007":
                    str += "\\a";
                    break;
                  case "000b":
                    str += "\\v";
                    break;
                  case "001b":
                    str += "\\e";
                    break;
                  case "0085":
                    str += "\\N";
                    break;
                  case "00a0":
                    str += "\\_";
                    break;
                  case "2028":
                    str += "\\L";
                    break;
                  case "2029":
                    str += "\\P";
                    break;
                  default:
                    if (code.substr(0, 2) === "00")
                      str += "\\x" + code.substr(2);
                    else
                      str += json.substr(i, 6);
                }
                i += 5;
                start = i + 1;
              }
              break;
            case "n":
              if (implicitKey || json[i + 2] === '"' || json.length < minMultiLineLength) {
                i += 1;
              } else {
                str += json.slice(start, i) + "\n\n";
                while (json[i + 2] === "\\" && json[i + 3] === "n" && json[i + 4] !== '"') {
                  str += "\n";
                  i += 2;
                }
                str += indent;
                if (json[i + 2] === " ")
                  str += "\\";
                i += 1;
                start = i + 1;
              }
              break;
            default:
              i += 1;
          }
      }
      str = start ? str + json.slice(start) : json;
      return implicitKey ? str : foldFlowLines.foldFlowLines(str, indent, foldFlowLines.FOLD_QUOTED, getFoldOptions(ctx, false));
    }
    function singleQuotedString(value, ctx) {
      if (ctx.options.singleQuote === false || ctx.implicitKey && value.includes("\n") || /[ \t]\n|\n[ \t]/.test(value))
        return doubleQuotedString(value, ctx);
      const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
      const res = "'" + value.replace(/'/g, "''").replace(/\n+/g, `$&
${indent}`) + "'";
      return ctx.implicitKey ? res : foldFlowLines.foldFlowLines(res, indent, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
    }
    function quotedString(value, ctx) {
      const { singleQuote } = ctx.options;
      let qs;
      if (singleQuote === false)
        qs = doubleQuotedString;
      else {
        const hasDouble = value.includes('"');
        const hasSingle = value.includes("'");
        if (hasDouble && !hasSingle)
          qs = singleQuotedString;
        else if (hasSingle && !hasDouble)
          qs = doubleQuotedString;
        else
          qs = singleQuote ? singleQuotedString : doubleQuotedString;
      }
      return qs(value, ctx);
    }
    var blockEndNewlines;
    try {
      blockEndNewlines = new RegExp("(^|(?<!\n))\n+(?!\n|$)", "g");
    } catch {
      blockEndNewlines = /\n+(?!\n|$)/g;
    }
    function blockString({ comment, type, value }, ctx, onComment, onChompKeep) {
      const { blockQuote, commentString, lineWidth } = ctx.options;
      if (!blockQuote || /\n[\t ]+$/.test(value)) {
        return quotedString(value, ctx);
      }
      const indent = ctx.indent || (ctx.forceBlockIndent || containsDocumentMarker(value) ? "  " : "");
      const literal = blockQuote === "literal" ? true : blockQuote === "folded" || type === Scalar.Scalar.BLOCK_FOLDED ? false : type === Scalar.Scalar.BLOCK_LITERAL ? true : !lineLengthOverLimit(value, lineWidth, indent.length);
      if (!value)
        return literal ? "|\n" : ">\n";
      let chomp;
      let endStart;
      for (endStart = value.length; endStart > 0; --endStart) {
        const ch = value[endStart - 1];
        if (ch !== "\n" && ch !== "	" && ch !== " ")
          break;
      }
      let end = value.substring(endStart);
      const endNlPos = end.indexOf("\n");
      if (endNlPos === -1) {
        chomp = "-";
      } else if (value === end || endNlPos !== end.length - 1) {
        chomp = "+";
        if (onChompKeep)
          onChompKeep();
      } else {
        chomp = "";
      }
      if (end) {
        value = value.slice(0, -end.length);
        if (end[end.length - 1] === "\n")
          end = end.slice(0, -1);
        end = end.replace(blockEndNewlines, `$&${indent}`);
      }
      let startWithSpace = false;
      let startEnd;
      let startNlPos = -1;
      for (startEnd = 0; startEnd < value.length; ++startEnd) {
        const ch = value[startEnd];
        if (ch === " ")
          startWithSpace = true;
        else if (ch === "\n")
          startNlPos = startEnd;
        else
          break;
      }
      let start = value.substring(0, startNlPos < startEnd ? startNlPos + 1 : startEnd);
      if (start) {
        value = value.substring(start.length);
        start = start.replace(/\n+/g, `$&${indent}`);
      }
      const indentSize = indent ? "2" : "1";
      let header = (startWithSpace ? indentSize : "") + chomp;
      if (comment) {
        header += " " + commentString(comment.replace(/ ?[\r\n]+/g, " "));
        if (onComment)
          onComment();
      }
      if (!literal) {
        const foldedValue = value.replace(/\n+/g, "\n$&").replace(/(?:^|\n)([\t ].*)(?:([\n\t ]*)\n(?![\n\t ]))?/g, "$1$2").replace(/\n+/g, `$&${indent}`);
        let literalFallback = false;
        const foldOptions = getFoldOptions(ctx, true);
        if (blockQuote !== "folded" && type !== Scalar.Scalar.BLOCK_FOLDED) {
          foldOptions.onOverflow = () => {
            literalFallback = true;
          };
        }
        const body = foldFlowLines.foldFlowLines(`${start}${foldedValue}${end}`, indent, foldFlowLines.FOLD_BLOCK, foldOptions);
        if (!literalFallback)
          return `>${header}
${indent}${body}`;
      }
      value = value.replace(/\n+/g, `$&${indent}`);
      return `|${header}
${indent}${start}${value}${end}`;
    }
    function plainString(item, ctx, onComment, onChompKeep) {
      const { type, value } = item;
      const { actualString, implicitKey, indent, indentStep, inFlow } = ctx;
      if (implicitKey && value.includes("\n") || inFlow && /[[\]{},]/.test(value)) {
        return quotedString(value, ctx);
      }
      if (/^[\n\t ,[\]{}#&*!|>'"%@`]|^[?-]$|^[?-][ \t]|[\n:][ \t]|[ \t]\n|[\n\t ]#|[\n\t :]$/.test(value)) {
        return implicitKey || inFlow || !value.includes("\n") ? quotedString(value, ctx) : blockString(item, ctx, onComment, onChompKeep);
      }
      if (!implicitKey && !inFlow && type !== Scalar.Scalar.PLAIN && value.includes("\n")) {
        return blockString(item, ctx, onComment, onChompKeep);
      }
      if (containsDocumentMarker(value)) {
        if (indent === "") {
          ctx.forceBlockIndent = true;
          return blockString(item, ctx, onComment, onChompKeep);
        } else if (implicitKey && indent === indentStep) {
          return quotedString(value, ctx);
        }
      }
      const str = value.replace(/\n+/g, `$&
${indent}`);
      if (actualString) {
        const test = (tag) => tag.default && tag.tag !== "tag:yaml.org,2002:str" && tag.test?.test(str);
        const { compat, tags } = ctx.doc.schema;
        if (tags.some(test) || compat?.some(test))
          return quotedString(value, ctx);
      }
      return implicitKey ? str : foldFlowLines.foldFlowLines(str, indent, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
    }
    function stringifyString(item, ctx, onComment, onChompKeep) {
      const { implicitKey, inFlow } = ctx;
      const ss = typeof item.value === "string" ? item : Object.assign({}, item, { value: String(item.value) });
      let { type } = item;
      if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
        if (/[\x00-\x08\x0b-\x1f\x7f-\x9f\u{D800}-\u{DFFF}]/u.test(ss.value))
          type = Scalar.Scalar.QUOTE_DOUBLE;
      }
      const _stringify = (_type) => {
        switch (_type) {
          case Scalar.Scalar.BLOCK_FOLDED:
          case Scalar.Scalar.BLOCK_LITERAL:
            return implicitKey || inFlow ? quotedString(ss.value, ctx) : blockString(ss, ctx, onComment, onChompKeep);
          case Scalar.Scalar.QUOTE_DOUBLE:
            return doubleQuotedString(ss.value, ctx);
          case Scalar.Scalar.QUOTE_SINGLE:
            return singleQuotedString(ss.value, ctx);
          case Scalar.Scalar.PLAIN:
            return plainString(ss, ctx, onComment, onChompKeep);
          default:
            return null;
        }
      };
      let res = _stringify(type);
      if (res === null) {
        const { defaultKeyType, defaultStringType } = ctx.options;
        const t = implicitKey && defaultKeyType || defaultStringType;
        res = _stringify(t);
        if (res === null)
          throw new Error(`Unsupported default string type ${t}`);
      }
      return res;
    }
    exports.stringifyString = stringifyString;
  }
});

// node_modules/yaml/dist/stringify/stringify.js
var require_stringify = __commonJS({
  "node_modules/yaml/dist/stringify/stringify.js"(exports) {
    "use strict";
    var anchors = require_anchors();
    var identity = require_identity();
    var stringifyComment = require_stringifyComment();
    var stringifyString = require_stringifyString();
    function createStringifyContext(doc, options) {
      const opt = Object.assign({
        blockQuote: true,
        commentString: stringifyComment.stringifyComment,
        defaultKeyType: null,
        defaultStringType: "PLAIN",
        directives: null,
        doubleQuotedAsJSON: false,
        doubleQuotedMinMultiLineLength: 40,
        falseStr: "false",
        flowCollectionPadding: true,
        indentSeq: true,
        lineWidth: 80,
        minContentWidth: 20,
        nullStr: "null",
        simpleKeys: false,
        singleQuote: null,
        trailingComma: false,
        trueStr: "true",
        verifyAliasOrder: true
      }, doc.schema.toStringOptions, options);
      let inFlow;
      switch (opt.collectionStyle) {
        case "block":
          inFlow = false;
          break;
        case "flow":
          inFlow = true;
          break;
        default:
          inFlow = null;
      }
      return {
        anchors: /* @__PURE__ */ new Set(),
        doc,
        flowCollectionPadding: opt.flowCollectionPadding ? " " : "",
        indent: "",
        indentStep: typeof opt.indent === "number" ? " ".repeat(opt.indent) : "  ",
        inFlow,
        options: opt
      };
    }
    function getTagObject(tags, item) {
      if (item.tag) {
        const match = tags.filter((t) => t.tag === item.tag);
        if (match.length > 0)
          return match.find((t) => t.format === item.format) ?? match[0];
      }
      let tagObj = void 0;
      let obj;
      if (identity.isScalar(item)) {
        obj = item.value;
        let match = tags.filter((t) => t.identify?.(obj));
        if (match.length > 1) {
          const testMatch = match.filter((t) => t.test);
          if (testMatch.length > 0)
            match = testMatch;
        }
        tagObj = match.find((t) => t.format === item.format) ?? match.find((t) => !t.format);
      } else {
        obj = item;
        tagObj = tags.find((t) => t.nodeClass && obj instanceof t.nodeClass);
      }
      if (!tagObj) {
        const name = obj?.constructor?.name ?? (obj === null ? "null" : typeof obj);
        throw new Error(`Tag not resolved for ${name} value`);
      }
      return tagObj;
    }
    function stringifyProps(node, tagObj, { anchors: anchors$1, doc }) {
      if (!doc.directives)
        return "";
      const props = [];
      const anchor = (identity.isScalar(node) || identity.isCollection(node)) && node.anchor;
      if (anchor && anchors.anchorIsValid(anchor)) {
        anchors$1.add(anchor);
        props.push(`&${anchor}`);
      }
      const tag = node.tag ?? (tagObj.default ? null : tagObj.tag);
      if (tag)
        props.push(doc.directives.tagString(tag));
      return props.join(" ");
    }
    function stringify(item, ctx, onComment, onChompKeep) {
      if (identity.isPair(item))
        return item.toString(ctx, onComment, onChompKeep);
      if (identity.isAlias(item)) {
        if (ctx.doc.directives)
          return item.toString(ctx);
        if (ctx.resolvedAliases?.has(item)) {
          throw new TypeError(`Cannot stringify circular structure without alias nodes`);
        } else {
          if (ctx.resolvedAliases)
            ctx.resolvedAliases.add(item);
          else
            ctx.resolvedAliases = /* @__PURE__ */ new Set([item]);
          item = item.resolve(ctx.doc);
        }
      }
      let tagObj = void 0;
      const node = identity.isNode(item) ? item : ctx.doc.createNode(item, { onTagObj: (o) => tagObj = o });
      tagObj ?? (tagObj = getTagObject(ctx.doc.schema.tags, node));
      const props = stringifyProps(node, tagObj, ctx);
      if (props.length > 0)
        ctx.indentAtStart = (ctx.indentAtStart ?? 0) + props.length + 1;
      const str = typeof tagObj.stringify === "function" ? tagObj.stringify(node, ctx, onComment, onChompKeep) : identity.isScalar(node) ? stringifyString.stringifyString(node, ctx, onComment, onChompKeep) : node.toString(ctx, onComment, onChompKeep);
      if (!props)
        return str;
      return identity.isScalar(node) || str[0] === "{" || str[0] === "[" ? `${props} ${str}` : `${props}
${ctx.indent}${str}`;
    }
    exports.createStringifyContext = createStringifyContext;
    exports.stringify = stringify;
  }
});

// node_modules/yaml/dist/stringify/stringifyPair.js
var require_stringifyPair = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyPair.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var stringify = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyPair({ key, value }, ctx, onComment, onChompKeep) {
      const { allNullValues, doc, indent, indentStep, options: { commentString, indentSeq, simpleKeys } } = ctx;
      let keyComment = identity.isNode(key) && key.comment || null;
      if (simpleKeys) {
        if (keyComment) {
          throw new Error("With simple keys, key nodes cannot have comments");
        }
        if (identity.isCollection(key) || !identity.isNode(key) && typeof key === "object") {
          const msg = "With simple keys, collection cannot be used as a key value";
          throw new Error(msg);
        }
      }
      let explicitKey = !simpleKeys && (!key || keyComment && value == null && !ctx.inFlow || identity.isCollection(key) || (identity.isScalar(key) ? key.type === Scalar.Scalar.BLOCK_FOLDED || key.type === Scalar.Scalar.BLOCK_LITERAL : typeof key === "object"));
      ctx = Object.assign({}, ctx, {
        allNullValues: false,
        implicitKey: !explicitKey && (simpleKeys || !allNullValues),
        indent: indent + indentStep
      });
      let keyCommentDone = false;
      let chompKeep = false;
      let str = stringify.stringify(key, ctx, () => keyCommentDone = true, () => chompKeep = true);
      if (!explicitKey && !ctx.inFlow && str.length > 1024) {
        if (simpleKeys)
          throw new Error("With simple keys, single line scalar must not span more than 1024 characters");
        explicitKey = true;
      }
      if (ctx.inFlow) {
        if (allNullValues || value == null) {
          if (keyCommentDone && onComment)
            onComment();
          return str === "" ? "?" : explicitKey ? `? ${str}` : str;
        }
      } else if (allNullValues && !simpleKeys || value == null && explicitKey) {
        str = `? ${str}`;
        if (keyComment && !keyCommentDone) {
          str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
        } else if (chompKeep && onChompKeep)
          onChompKeep();
        return str;
      }
      if (keyCommentDone)
        keyComment = null;
      if (explicitKey) {
        if (keyComment)
          str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
        str = `? ${str}
${indent}:`;
      } else {
        str = `${str}:`;
        if (keyComment)
          str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
      }
      let vsb, vcb, valueComment;
      if (identity.isNode(value)) {
        vsb = !!value.spaceBefore;
        vcb = value.commentBefore;
        valueComment = value.comment;
      } else {
        vsb = false;
        vcb = null;
        valueComment = null;
        if (value && typeof value === "object")
          value = doc.createNode(value);
      }
      ctx.implicitKey = false;
      if (!explicitKey && !keyComment && identity.isScalar(value))
        ctx.indentAtStart = str.length + 1;
      chompKeep = false;
      if (!indentSeq && indentStep.length >= 2 && !ctx.inFlow && !explicitKey && identity.isSeq(value) && !value.flow && !value.tag && !value.anchor) {
        ctx.indent = ctx.indent.substring(2);
      }
      let valueCommentDone = false;
      const valueStr = stringify.stringify(value, ctx, () => valueCommentDone = true, () => chompKeep = true);
      let ws = " ";
      if (keyComment || vsb || vcb) {
        ws = vsb ? "\n" : "";
        if (vcb) {
          const cs = commentString(vcb);
          ws += `
${stringifyComment.indentComment(cs, ctx.indent)}`;
        }
        if (valueStr === "" && !ctx.inFlow) {
          if (ws === "\n" && valueComment)
            ws = "\n\n";
        } else {
          ws += `
${ctx.indent}`;
        }
      } else if (!explicitKey && identity.isCollection(value)) {
        const vs0 = valueStr[0];
        const nl0 = valueStr.indexOf("\n");
        const hasNewline = nl0 !== -1;
        const flow = ctx.inFlow ?? value.flow ?? value.items.length === 0;
        if (hasNewline || !flow) {
          let hasPropsLine = false;
          if (hasNewline && (vs0 === "&" || vs0 === "!")) {
            let sp0 = valueStr.indexOf(" ");
            if (vs0 === "&" && sp0 !== -1 && sp0 < nl0 && valueStr[sp0 + 1] === "!") {
              sp0 = valueStr.indexOf(" ", sp0 + 1);
            }
            if (sp0 === -1 || nl0 < sp0)
              hasPropsLine = true;
          }
          if (!hasPropsLine)
            ws = `
${ctx.indent}`;
        }
      } else if (valueStr === "" || valueStr[0] === "\n") {
        ws = "";
      }
      str += ws + valueStr;
      if (ctx.inFlow) {
        if (valueCommentDone && onComment)
          onComment();
      } else if (valueComment && !valueCommentDone) {
        str += stringifyComment.lineComment(str, ctx.indent, commentString(valueComment));
      } else if (chompKeep && onChompKeep) {
        onChompKeep();
      }
      return str;
    }
    exports.stringifyPair = stringifyPair;
  }
});

// node_modules/yaml/dist/log.js
var require_log = __commonJS({
  "node_modules/yaml/dist/log.js"(exports) {
    "use strict";
    var node_process = __require("process");
    function debug(logLevel, ...messages) {
      if (logLevel === "debug")
        console.log(...messages);
    }
    function warn(logLevel, warning) {
      if (logLevel === "debug" || logLevel === "warn") {
        if (typeof node_process.emitWarning === "function")
          node_process.emitWarning(warning);
        else
          console.warn(warning);
      }
    }
    exports.debug = debug;
    exports.warn = warn;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/merge.js
var require_merge = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/merge.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var MERGE_KEY = "<<";
    var merge = {
      identify: (value) => value === MERGE_KEY || typeof value === "symbol" && value.description === MERGE_KEY,
      default: "key",
      tag: "tag:yaml.org,2002:merge",
      test: /^<<$/,
      resolve: () => Object.assign(new Scalar.Scalar(Symbol(MERGE_KEY)), {
        addToJSMap: addMergeToJSMap
      }),
      stringify: () => MERGE_KEY
    };
    var isMergeKey = (ctx, key) => (merge.identify(key) || identity.isScalar(key) && (!key.type || key.type === Scalar.Scalar.PLAIN) && merge.identify(key.value)) && ctx?.doc.schema.tags.some((tag) => tag.tag === merge.tag && tag.default);
    function addMergeToJSMap(ctx, map, value) {
      const source = resolveAliasValue(ctx, value);
      if (identity.isSeq(source))
        for (const it of source.items)
          mergeValue(ctx, map, it);
      else if (Array.isArray(source))
        for (const it of source)
          mergeValue(ctx, map, it);
      else
        mergeValue(ctx, map, source);
    }
    function mergeValue(ctx, map, value) {
      const source = resolveAliasValue(ctx, value);
      if (!identity.isMap(source))
        throw new Error("Merge sources must be maps or map aliases");
      const srcMap = source.toJSON(null, ctx, Map);
      for (const [key, value2] of srcMap) {
        if (map instanceof Map) {
          if (!map.has(key))
            map.set(key, value2);
        } else if (map instanceof Set) {
          map.add(key);
        } else if (!Object.prototype.hasOwnProperty.call(map, key)) {
          Object.defineProperty(map, key, {
            value: value2,
            writable: true,
            enumerable: true,
            configurable: true
          });
        }
      }
      return map;
    }
    function resolveAliasValue(ctx, value) {
      return ctx && identity.isAlias(value) ? value.resolve(ctx.doc, ctx) : value;
    }
    exports.addMergeToJSMap = addMergeToJSMap;
    exports.isMergeKey = isMergeKey;
    exports.merge = merge;
  }
});

// node_modules/yaml/dist/nodes/addPairToJSMap.js
var require_addPairToJSMap = __commonJS({
  "node_modules/yaml/dist/nodes/addPairToJSMap.js"(exports) {
    "use strict";
    var log = require_log();
    var merge = require_merge();
    var stringify = require_stringify();
    var identity = require_identity();
    var toJS = require_toJS();
    function addPairToJSMap(ctx, map, { key, value }) {
      if (identity.isNode(key) && key.addToJSMap)
        key.addToJSMap(ctx, map, value);
      else if (merge.isMergeKey(ctx, key))
        merge.addMergeToJSMap(ctx, map, value);
      else {
        const jsKey = toJS.toJS(key, "", ctx);
        if (map instanceof Map) {
          map.set(jsKey, toJS.toJS(value, jsKey, ctx));
        } else if (map instanceof Set) {
          map.add(jsKey);
        } else {
          const stringKey = stringifyKey(key, jsKey, ctx);
          const jsValue = toJS.toJS(value, stringKey, ctx);
          if (stringKey in map)
            Object.defineProperty(map, stringKey, {
              value: jsValue,
              writable: true,
              enumerable: true,
              configurable: true
            });
          else
            map[stringKey] = jsValue;
        }
      }
      return map;
    }
    function stringifyKey(key, jsKey, ctx) {
      if (jsKey === null)
        return "";
      if (typeof jsKey !== "object")
        return String(jsKey);
      if (identity.isNode(key) && ctx?.doc) {
        const strCtx = stringify.createStringifyContext(ctx.doc, {});
        strCtx.anchors = /* @__PURE__ */ new Set();
        for (const node of ctx.anchors.keys())
          strCtx.anchors.add(node.anchor);
        strCtx.inFlow = true;
        strCtx.inStringifyKey = true;
        const strKey = key.toString(strCtx);
        if (!ctx.mapKeyWarned) {
          let jsonStr = JSON.stringify(strKey);
          if (jsonStr.length > 40)
            jsonStr = jsonStr.substring(0, 36) + '..."';
          log.warn(ctx.doc.options.logLevel, `Keys with collection values will be stringified due to JS Object restrictions: ${jsonStr}. Set mapAsMap: true to use object keys.`);
          ctx.mapKeyWarned = true;
        }
        return strKey;
      }
      return JSON.stringify(jsKey);
    }
    exports.addPairToJSMap = addPairToJSMap;
  }
});

// node_modules/yaml/dist/nodes/Pair.js
var require_Pair = __commonJS({
  "node_modules/yaml/dist/nodes/Pair.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var stringifyPair = require_stringifyPair();
    var addPairToJSMap = require_addPairToJSMap();
    var identity = require_identity();
    function createPair(key, value, ctx) {
      const k = createNode.createNode(key, void 0, ctx);
      const v = createNode.createNode(value, void 0, ctx);
      return new Pair(k, v);
    }
    var Pair = class _Pair {
      constructor(key, value = null) {
        Object.defineProperty(this, identity.NODE_TYPE, { value: identity.PAIR });
        this.key = key;
        this.value = value;
      }
      clone(schema) {
        let { key, value } = this;
        if (identity.isNode(key))
          key = key.clone(schema);
        if (identity.isNode(value))
          value = value.clone(schema);
        return new _Pair(key, value);
      }
      toJSON(_, ctx) {
        const pair = ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
        return addPairToJSMap.addPairToJSMap(ctx, pair, this);
      }
      toString(ctx, onComment, onChompKeep) {
        return ctx?.doc ? stringifyPair.stringifyPair(this, ctx, onComment, onChompKeep) : JSON.stringify(this);
      }
    };
    exports.Pair = Pair;
    exports.createPair = createPair;
  }
});

// node_modules/yaml/dist/stringify/stringifyCollection.js
var require_stringifyCollection = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyCollection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var stringify = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyCollection(collection, ctx, options) {
      const flow = ctx.inFlow ?? collection.flow;
      const stringify2 = flow ? stringifyFlowCollection : stringifyBlockCollection;
      return stringify2(collection, ctx, options);
    }
    function stringifyBlockCollection({ comment, items }, ctx, { blockItemPrefix, flowChars, itemIndent, onChompKeep, onComment }) {
      const { indent, options: { commentString } } = ctx;
      const itemCtx = Object.assign({}, ctx, { indent: itemIndent, type: null });
      let chompKeep = false;
      const lines = [];
      for (let i = 0; i < items.length; ++i) {
        const item = items[i];
        let comment2 = null;
        if (identity.isNode(item)) {
          if (!chompKeep && item.spaceBefore)
            lines.push("");
          addCommentBefore(ctx, lines, item.commentBefore, chompKeep);
          if (item.comment)
            comment2 = item.comment;
        } else if (identity.isPair(item)) {
          const ik = identity.isNode(item.key) ? item.key : null;
          if (ik) {
            if (!chompKeep && ik.spaceBefore)
              lines.push("");
            addCommentBefore(ctx, lines, ik.commentBefore, chompKeep);
          }
        }
        chompKeep = false;
        let str2 = stringify.stringify(item, itemCtx, () => comment2 = null, () => chompKeep = true);
        if (comment2)
          str2 += stringifyComment.lineComment(str2, itemIndent, commentString(comment2));
        if (chompKeep && comment2)
          chompKeep = false;
        lines.push(blockItemPrefix + str2);
      }
      let str;
      if (lines.length === 0) {
        str = flowChars.start + flowChars.end;
      } else {
        str = lines[0];
        for (let i = 1; i < lines.length; ++i) {
          const line = lines[i];
          str += line ? `
${indent}${line}` : "\n";
        }
      }
      if (comment) {
        str += "\n" + stringifyComment.indentComment(commentString(comment), indent);
        if (onComment)
          onComment();
      } else if (chompKeep && onChompKeep)
        onChompKeep();
      return str;
    }
    function stringifyFlowCollection({ items }, ctx, { flowChars, itemIndent }) {
      const { indent, indentStep, flowCollectionPadding: fcPadding, options: { commentString } } = ctx;
      itemIndent += indentStep;
      const itemCtx = Object.assign({}, ctx, {
        indent: itemIndent,
        inFlow: true,
        type: null
      });
      let reqNewline = false;
      let linesAtValue = 0;
      const lines = [];
      for (let i = 0; i < items.length; ++i) {
        const item = items[i];
        let comment = null;
        if (identity.isNode(item)) {
          if (item.spaceBefore)
            lines.push("");
          addCommentBefore(ctx, lines, item.commentBefore, false);
          if (item.comment)
            comment = item.comment;
        } else if (identity.isPair(item)) {
          const ik = identity.isNode(item.key) ? item.key : null;
          if (ik) {
            if (ik.spaceBefore)
              lines.push("");
            addCommentBefore(ctx, lines, ik.commentBefore, false);
            if (ik.comment)
              reqNewline = true;
          }
          const iv = identity.isNode(item.value) ? item.value : null;
          if (iv) {
            if (iv.comment)
              comment = iv.comment;
            if (iv.commentBefore)
              reqNewline = true;
          } else if (item.value == null && ik?.comment) {
            comment = ik.comment;
          }
        }
        if (comment)
          reqNewline = true;
        let str = stringify.stringify(item, itemCtx, () => comment = null);
        reqNewline || (reqNewline = lines.length > linesAtValue || str.includes("\n"));
        if (i < items.length - 1) {
          str += ",";
        } else if (ctx.options.trailingComma) {
          if (ctx.options.lineWidth > 0) {
            reqNewline || (reqNewline = lines.reduce((sum, line) => sum + line.length + 2, 2) + (str.length + 2) > ctx.options.lineWidth);
          }
          if (reqNewline) {
            str += ",";
          }
        }
        if (comment)
          str += stringifyComment.lineComment(str, itemIndent, commentString(comment));
        lines.push(str);
        linesAtValue = lines.length;
      }
      const { start, end } = flowChars;
      if (lines.length === 0) {
        return start + end;
      } else {
        if (!reqNewline) {
          const len = lines.reduce((sum, line) => sum + line.length + 2, 2);
          reqNewline = ctx.options.lineWidth > 0 && len > ctx.options.lineWidth;
        }
        if (reqNewline) {
          let str = start;
          for (const line of lines)
            str += line ? `
${indentStep}${indent}${line}` : "\n";
          return `${str}
${indent}${end}`;
        } else {
          return `${start}${fcPadding}${lines.join(" ")}${fcPadding}${end}`;
        }
      }
    }
    function addCommentBefore({ indent, options: { commentString } }, lines, comment, chompKeep) {
      if (comment && chompKeep)
        comment = comment.replace(/^\n+/, "");
      if (comment) {
        const ic = stringifyComment.indentComment(commentString(comment), indent);
        lines.push(ic.trimStart());
      }
    }
    exports.stringifyCollection = stringifyCollection;
  }
});

// node_modules/yaml/dist/nodes/YAMLMap.js
var require_YAMLMap = __commonJS({
  "node_modules/yaml/dist/nodes/YAMLMap.js"(exports) {
    "use strict";
    var stringifyCollection = require_stringifyCollection();
    var addPairToJSMap = require_addPairToJSMap();
    var Collection = require_Collection();
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    function findPair(items, key) {
      const k = identity.isScalar(key) ? key.value : key;
      for (const it of items) {
        if (identity.isPair(it)) {
          if (it.key === key || it.key === k)
            return it;
          if (identity.isScalar(it.key) && it.key.value === k)
            return it;
        }
      }
      return void 0;
    }
    var YAMLMap = class extends Collection.Collection {
      static get tagName() {
        return "tag:yaml.org,2002:map";
      }
      constructor(schema) {
        super(identity.MAP, schema);
        this.items = [];
      }
      /**
       * A generic collection parsing method that can be extended
       * to other node classes that inherit from YAMLMap
       */
      static from(schema, obj, ctx) {
        const { keepUndefined, replacer } = ctx;
        const map = new this(schema);
        const add = (key, value) => {
          if (typeof replacer === "function")
            value = replacer.call(obj, key, value);
          else if (Array.isArray(replacer) && !replacer.includes(key))
            return;
          if (value !== void 0 || keepUndefined)
            map.items.push(Pair.createPair(key, value, ctx));
        };
        if (obj instanceof Map) {
          for (const [key, value] of obj)
            add(key, value);
        } else if (obj && typeof obj === "object") {
          for (const key of Object.keys(obj))
            add(key, obj[key]);
        }
        if (typeof schema.sortMapEntries === "function") {
          map.items.sort(schema.sortMapEntries);
        }
        return map;
      }
      /**
       * Adds a value to the collection.
       *
       * @param overwrite - If not set `true`, using a key that is already in the
       *   collection will throw. Otherwise, overwrites the previous value.
       */
      add(pair, overwrite) {
        let _pair;
        if (identity.isPair(pair))
          _pair = pair;
        else if (!pair || typeof pair !== "object" || !("key" in pair)) {
          _pair = new Pair.Pair(pair, pair?.value);
        } else
          _pair = new Pair.Pair(pair.key, pair.value);
        const prev = findPair(this.items, _pair.key);
        const sortEntries = this.schema?.sortMapEntries;
        if (prev) {
          if (!overwrite)
            throw new Error(`Key ${_pair.key} already set`);
          if (identity.isScalar(prev.value) && Scalar.isScalarValue(_pair.value))
            prev.value.value = _pair.value;
          else
            prev.value = _pair.value;
        } else if (sortEntries) {
          const i = this.items.findIndex((item) => sortEntries(_pair, item) < 0);
          if (i === -1)
            this.items.push(_pair);
          else
            this.items.splice(i, 0, _pair);
        } else {
          this.items.push(_pair);
        }
      }
      delete(key) {
        const it = findPair(this.items, key);
        if (!it)
          return false;
        const del = this.items.splice(this.items.indexOf(it), 1);
        return del.length > 0;
      }
      get(key, keepScalar) {
        const it = findPair(this.items, key);
        const node = it?.value;
        return (!keepScalar && identity.isScalar(node) ? node.value : node) ?? void 0;
      }
      has(key) {
        return !!findPair(this.items, key);
      }
      set(key, value) {
        this.add(new Pair.Pair(key, value), true);
      }
      /**
       * @param ctx - Conversion context, originally set in Document#toJS()
       * @param {Class} Type - If set, forces the returned collection type
       * @returns Instance of Type, Map, or Object
       */
      toJSON(_, ctx, Type) {
        const map = Type ? new Type() : ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
        if (ctx?.onCreate)
          ctx.onCreate(map);
        for (const item of this.items)
          addPairToJSMap.addPairToJSMap(ctx, map, item);
        return map;
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        for (const item of this.items) {
          if (!identity.isPair(item))
            throw new Error(`Map items must all be pairs; found ${JSON.stringify(item)} instead`);
        }
        if (!ctx.allNullValues && this.hasAllNullValues(false))
          ctx = Object.assign({}, ctx, { allNullValues: true });
        return stringifyCollection.stringifyCollection(this, ctx, {
          blockItemPrefix: "",
          flowChars: { start: "{", end: "}" },
          itemIndent: ctx.indent || "",
          onChompKeep,
          onComment
        });
      }
    };
    exports.YAMLMap = YAMLMap;
    exports.findPair = findPair;
  }
});

// node_modules/yaml/dist/schema/common/map.js
var require_map = __commonJS({
  "node_modules/yaml/dist/schema/common/map.js"(exports) {
    "use strict";
    var identity = require_identity();
    var YAMLMap = require_YAMLMap();
    var map = {
      collection: "map",
      default: true,
      nodeClass: YAMLMap.YAMLMap,
      tag: "tag:yaml.org,2002:map",
      resolve(map2, onError) {
        if (!identity.isMap(map2))
          onError("Expected a mapping for this tag");
        return map2;
      },
      createNode: (schema, obj, ctx) => YAMLMap.YAMLMap.from(schema, obj, ctx)
    };
    exports.map = map;
  }
});

// node_modules/yaml/dist/nodes/YAMLSeq.js
var require_YAMLSeq = __commonJS({
  "node_modules/yaml/dist/nodes/YAMLSeq.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var stringifyCollection = require_stringifyCollection();
    var Collection = require_Collection();
    var identity = require_identity();
    var Scalar = require_Scalar();
    var toJS = require_toJS();
    var YAMLSeq = class extends Collection.Collection {
      static get tagName() {
        return "tag:yaml.org,2002:seq";
      }
      constructor(schema) {
        super(identity.SEQ, schema);
        this.items = [];
      }
      add(value) {
        this.items.push(value);
      }
      /**
       * Removes a value from the collection.
       *
       * `key` must contain a representation of an integer for this to succeed.
       * It may be wrapped in a `Scalar`.
       *
       * @returns `true` if the item was found and removed.
       */
      delete(key) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          return false;
        const del = this.items.splice(idx, 1);
        return del.length > 0;
      }
      get(key, keepScalar) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          return void 0;
        const it = this.items[idx];
        return !keepScalar && identity.isScalar(it) ? it.value : it;
      }
      /**
       * Checks if the collection includes a value with the key `key`.
       *
       * `key` must contain a representation of an integer for this to succeed.
       * It may be wrapped in a `Scalar`.
       */
      has(key) {
        const idx = asItemIndex(key);
        return typeof idx === "number" && idx < this.items.length;
      }
      /**
       * Sets a value in this collection. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       *
       * If `key` does not contain a representation of an integer, this will throw.
       * It may be wrapped in a `Scalar`.
       */
      set(key, value) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          throw new Error(`Expected a valid index, not ${key}.`);
        const prev = this.items[idx];
        if (identity.isScalar(prev) && Scalar.isScalarValue(value))
          prev.value = value;
        else
          this.items[idx] = value;
      }
      toJSON(_, ctx) {
        const seq = [];
        if (ctx?.onCreate)
          ctx.onCreate(seq);
        let i = 0;
        for (const item of this.items)
          seq.push(toJS.toJS(item, String(i++), ctx));
        return seq;
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        return stringifyCollection.stringifyCollection(this, ctx, {
          blockItemPrefix: "- ",
          flowChars: { start: "[", end: "]" },
          itemIndent: (ctx.indent || "") + "  ",
          onChompKeep,
          onComment
        });
      }
      static from(schema, obj, ctx) {
        const { replacer } = ctx;
        const seq = new this(schema);
        if (obj && Symbol.iterator in Object(obj)) {
          let i = 0;
          for (let it of obj) {
            if (typeof replacer === "function") {
              const key = obj instanceof Set ? it : String(i++);
              it = replacer.call(obj, key, it);
            }
            seq.items.push(createNode.createNode(it, void 0, ctx));
          }
        }
        return seq;
      }
    };
    function asItemIndex(key) {
      let idx = identity.isScalar(key) ? key.value : key;
      if (idx && typeof idx === "string")
        idx = Number(idx);
      return typeof idx === "number" && Number.isInteger(idx) && idx >= 0 ? idx : null;
    }
    exports.YAMLSeq = YAMLSeq;
  }
});

// node_modules/yaml/dist/schema/common/seq.js
var require_seq = __commonJS({
  "node_modules/yaml/dist/schema/common/seq.js"(exports) {
    "use strict";
    var identity = require_identity();
    var YAMLSeq = require_YAMLSeq();
    var seq = {
      collection: "seq",
      default: true,
      nodeClass: YAMLSeq.YAMLSeq,
      tag: "tag:yaml.org,2002:seq",
      resolve(seq2, onError) {
        if (!identity.isSeq(seq2))
          onError("Expected a sequence for this tag");
        return seq2;
      },
      createNode: (schema, obj, ctx) => YAMLSeq.YAMLSeq.from(schema, obj, ctx)
    };
    exports.seq = seq;
  }
});

// node_modules/yaml/dist/schema/common/string.js
var require_string = __commonJS({
  "node_modules/yaml/dist/schema/common/string.js"(exports) {
    "use strict";
    var stringifyString = require_stringifyString();
    var string = {
      identify: (value) => typeof value === "string",
      default: true,
      tag: "tag:yaml.org,2002:str",
      resolve: (str) => str,
      stringify(item, ctx, onComment, onChompKeep) {
        ctx = Object.assign({ actualString: true }, ctx);
        return stringifyString.stringifyString(item, ctx, onComment, onChompKeep);
      }
    };
    exports.string = string;
  }
});

// node_modules/yaml/dist/schema/common/null.js
var require_null = __commonJS({
  "node_modules/yaml/dist/schema/common/null.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var nullTag = {
      identify: (value) => value == null,
      createNode: () => new Scalar.Scalar(null),
      default: true,
      tag: "tag:yaml.org,2002:null",
      test: /^(?:~|[Nn]ull|NULL)?$/,
      resolve: () => new Scalar.Scalar(null),
      stringify: ({ source }, ctx) => typeof source === "string" && nullTag.test.test(source) ? source : ctx.options.nullStr
    };
    exports.nullTag = nullTag;
  }
});

// node_modules/yaml/dist/schema/core/bool.js
var require_bool = __commonJS({
  "node_modules/yaml/dist/schema/core/bool.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var boolTag = {
      identify: (value) => typeof value === "boolean",
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:[Tt]rue|TRUE|[Ff]alse|FALSE)$/,
      resolve: (str) => new Scalar.Scalar(str[0] === "t" || str[0] === "T"),
      stringify({ source, value }, ctx) {
        if (source && boolTag.test.test(source)) {
          const sv = source[0] === "t" || source[0] === "T";
          if (value === sv)
            return source;
        }
        return value ? ctx.options.trueStr : ctx.options.falseStr;
      }
    };
    exports.boolTag = boolTag;
  }
});

// node_modules/yaml/dist/stringify/stringifyNumber.js
var require_stringifyNumber = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyNumber.js"(exports) {
    "use strict";
    function stringifyNumber({ format, minFractionDigits, tag, value }) {
      if (typeof value === "bigint")
        return String(value);
      const num = typeof value === "number" ? value : Number(value);
      if (!isFinite(num))
        return isNaN(num) ? ".nan" : num < 0 ? "-.inf" : ".inf";
      let n = Object.is(value, -0) ? "-0" : JSON.stringify(value);
      if (!format && minFractionDigits && (!tag || tag === "tag:yaml.org,2002:float") && /^-?\d/.test(n) && !n.includes("e")) {
        let i = n.indexOf(".");
        if (i < 0) {
          i = n.length;
          n += ".";
        }
        let d = minFractionDigits - (n.length - i - 1);
        while (d-- > 0)
          n += "0";
      }
      return n;
    }
    exports.stringifyNumber = stringifyNumber;
  }
});

// node_modules/yaml/dist/schema/core/float.js
var require_float = __commonJS({
  "node_modules/yaml/dist/schema/core/float.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var stringifyNumber = require_stringifyNumber();
    var floatNaN = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
      resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
      stringify: stringifyNumber.stringifyNumber
    };
    var floatExp = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "EXP",
      test: /^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)[eE][-+]?[0-9]+$/,
      resolve: (str) => parseFloat(str),
      stringify(node) {
        const num = Number(node.value);
        return isFinite(num) ? num.toExponential() : stringifyNumber.stringifyNumber(node);
      }
    };
    var float = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^[-+]?(?:\.[0-9]+|[0-9]+\.[0-9]*)$/,
      resolve(str) {
        const node = new Scalar.Scalar(parseFloat(str));
        const dot = str.indexOf(".");
        if (dot !== -1 && str[str.length - 1] === "0")
          node.minFractionDigits = str.length - dot - 1;
        return node;
      },
      stringify: stringifyNumber.stringifyNumber
    };
    exports.float = float;
    exports.floatExp = floatExp;
    exports.floatNaN = floatNaN;
  }
});

// node_modules/yaml/dist/schema/core/int.js
var require_int = __commonJS({
  "node_modules/yaml/dist/schema/core/int.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
    var intResolve = (str, offset, radix, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str.substring(offset), radix);
    function intStringify(node, radix, prefix) {
      const { value } = node;
      if (intIdentify(value) && value >= 0)
        return prefix + value.toString(radix);
      return stringifyNumber.stringifyNumber(node);
    }
    var intOct = {
      identify: (value) => intIdentify(value) && value >= 0,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "OCT",
      test: /^0o[0-7]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 8, opt),
      stringify: (node) => intStringify(node, 8, "0o")
    };
    var int = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      test: /^[-+]?[0-9]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 0, 10, opt),
      stringify: stringifyNumber.stringifyNumber
    };
    var intHex = {
      identify: (value) => intIdentify(value) && value >= 0,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "HEX",
      test: /^0x[0-9a-fA-F]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 16, opt),
      stringify: (node) => intStringify(node, 16, "0x")
    };
    exports.int = int;
    exports.intHex = intHex;
    exports.intOct = intOct;
  }
});

// node_modules/yaml/dist/schema/core/schema.js
var require_schema = __commonJS({
  "node_modules/yaml/dist/schema/core/schema.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var bool = require_bool();
    var float = require_float();
    var int = require_int();
    var schema = [
      map.map,
      seq.seq,
      string.string,
      _null.nullTag,
      bool.boolTag,
      int.intOct,
      int.int,
      int.intHex,
      float.floatNaN,
      float.floatExp,
      float.float
    ];
    exports.schema = schema;
  }
});

// node_modules/yaml/dist/schema/json/schema.js
var require_schema2 = __commonJS({
  "node_modules/yaml/dist/schema/json/schema.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var map = require_map();
    var seq = require_seq();
    function intIdentify(value) {
      return typeof value === "bigint" || Number.isInteger(value);
    }
    var stringifyJSON = ({ value }) => JSON.stringify(value);
    var jsonScalars = [
      {
        identify: (value) => typeof value === "string",
        default: true,
        tag: "tag:yaml.org,2002:str",
        resolve: (str) => str,
        stringify: stringifyJSON
      },
      {
        identify: (value) => value == null,
        createNode: () => new Scalar.Scalar(null),
        default: true,
        tag: "tag:yaml.org,2002:null",
        test: /^null$/,
        resolve: () => null,
        stringify: stringifyJSON
      },
      {
        identify: (value) => typeof value === "boolean",
        default: true,
        tag: "tag:yaml.org,2002:bool",
        test: /^true$|^false$/,
        resolve: (str) => str === "true",
        stringify: stringifyJSON
      },
      {
        identify: intIdentify,
        default: true,
        tag: "tag:yaml.org,2002:int",
        test: /^-?(?:0|[1-9][0-9]*)$/,
        resolve: (str, _onError, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str, 10),
        stringify: ({ value }) => intIdentify(value) ? value.toString() : JSON.stringify(value)
      },
      {
        identify: (value) => typeof value === "number",
        default: true,
        tag: "tag:yaml.org,2002:float",
        test: /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]*)?(?:[eE][-+]?[0-9]+)?$/,
        resolve: (str) => parseFloat(str),
        stringify: stringifyJSON
      }
    ];
    var jsonError = {
      default: true,
      tag: "",
      test: /^/,
      resolve(str, onError) {
        onError(`Unresolved plain scalar ${JSON.stringify(str)}`);
        return str;
      }
    };
    var schema = [map.map, seq.seq].concat(jsonScalars, jsonError);
    exports.schema = schema;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/binary.js
var require_binary = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/binary.js"(exports) {
    "use strict";
    var node_buffer = __require("buffer");
    var Scalar = require_Scalar();
    var stringifyString = require_stringifyString();
    var binary = {
      identify: (value) => value instanceof Uint8Array,
      // Buffer inherits from Uint8Array
      default: false,
      tag: "tag:yaml.org,2002:binary",
      /**
       * Returns a Buffer in node and an Uint8Array in browsers
       *
       * To use the resulting buffer as an image, you'll want to do something like:
       *
       *   const blob = new Blob([buffer], { type: 'image/jpeg' })
       *   document.querySelector('#photo').src = URL.createObjectURL(blob)
       */
      resolve(src, onError) {
        if (typeof node_buffer.Buffer === "function") {
          return node_buffer.Buffer.from(src, "base64");
        } else if (typeof atob === "function") {
          const str = atob(src.replace(/[\n\r]/g, ""));
          const buffer = new Uint8Array(str.length);
          for (let i = 0; i < str.length; ++i)
            buffer[i] = str.charCodeAt(i);
          return buffer;
        } else {
          onError("This environment does not support reading binary tags; either Buffer or atob is required");
          return src;
        }
      },
      stringify({ comment, type, value }, ctx, onComment, onChompKeep) {
        if (!value)
          return "";
        const buf = value;
        let str;
        if (typeof node_buffer.Buffer === "function") {
          str = buf instanceof node_buffer.Buffer ? buf.toString("base64") : node_buffer.Buffer.from(buf.buffer).toString("base64");
        } else if (typeof btoa === "function") {
          let s = "";
          for (let i = 0; i < buf.length; ++i)
            s += String.fromCharCode(buf[i]);
          str = btoa(s);
        } else {
          throw new Error("This environment does not support writing binary tags; either Buffer or btoa is required");
        }
        type ?? (type = Scalar.Scalar.BLOCK_LITERAL);
        if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
          const lineWidth = Math.max(ctx.options.lineWidth - ctx.indent.length, ctx.options.minContentWidth);
          const n = Math.ceil(str.length / lineWidth);
          const lines = new Array(n);
          for (let i = 0, o = 0; i < n; ++i, o += lineWidth) {
            lines[i] = str.substr(o, lineWidth);
          }
          str = lines.join(type === Scalar.Scalar.BLOCK_LITERAL ? "\n" : " ");
        }
        return stringifyString.stringifyString({ comment, type, value: str }, ctx, onComment, onChompKeep);
      }
    };
    exports.binary = binary;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/pairs.js
var require_pairs = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/pairs.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    var YAMLSeq = require_YAMLSeq();
    function resolvePairs(seq, onError) {
      if (identity.isSeq(seq)) {
        for (let i = 0; i < seq.items.length; ++i) {
          let item = seq.items[i];
          if (identity.isPair(item))
            continue;
          else if (identity.isMap(item)) {
            if (item.items.length > 1)
              onError("Each pair must have its own sequence indicator");
            const pair = item.items[0] || new Pair.Pair(new Scalar.Scalar(null));
            if (item.commentBefore)
              pair.key.commentBefore = pair.key.commentBefore ? `${item.commentBefore}
${pair.key.commentBefore}` : item.commentBefore;
            if (item.comment) {
              const cn = pair.value ?? pair.key;
              cn.comment = cn.comment ? `${item.comment}
${cn.comment}` : item.comment;
            }
            item = pair;
          }
          seq.items[i] = identity.isPair(item) ? item : new Pair.Pair(item);
        }
      } else
        onError("Expected a sequence for this tag");
      return seq;
    }
    function createPairs(schema, iterable, ctx) {
      const { replacer } = ctx;
      const pairs2 = new YAMLSeq.YAMLSeq(schema);
      pairs2.tag = "tag:yaml.org,2002:pairs";
      let i = 0;
      if (iterable && Symbol.iterator in Object(iterable))
        for (let it of iterable) {
          if (typeof replacer === "function")
            it = replacer.call(iterable, String(i++), it);
          let key, value;
          if (Array.isArray(it)) {
            if (it.length === 2) {
              key = it[0];
              value = it[1];
            } else
              throw new TypeError(`Expected [key, value] tuple: ${it}`);
          } else if (it && it instanceof Object) {
            const keys = Object.keys(it);
            if (keys.length === 1) {
              key = keys[0];
              value = it[key];
            } else {
              throw new TypeError(`Expected tuple with one key, not ${keys.length} keys`);
            }
          } else {
            key = it;
          }
          pairs2.items.push(Pair.createPair(key, value, ctx));
        }
      return pairs2;
    }
    var pairs = {
      collection: "seq",
      default: false,
      tag: "tag:yaml.org,2002:pairs",
      resolve: resolvePairs,
      createNode: createPairs
    };
    exports.createPairs = createPairs;
    exports.pairs = pairs;
    exports.resolvePairs = resolvePairs;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/omap.js
var require_omap = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/omap.js"(exports) {
    "use strict";
    var identity = require_identity();
    var toJS = require_toJS();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var pairs = require_pairs();
    var YAMLOMap = class _YAMLOMap extends YAMLSeq.YAMLSeq {
      constructor() {
        super();
        this.add = YAMLMap.YAMLMap.prototype.add.bind(this);
        this.delete = YAMLMap.YAMLMap.prototype.delete.bind(this);
        this.get = YAMLMap.YAMLMap.prototype.get.bind(this);
        this.has = YAMLMap.YAMLMap.prototype.has.bind(this);
        this.set = YAMLMap.YAMLMap.prototype.set.bind(this);
        this.tag = _YAMLOMap.tag;
      }
      /**
       * If `ctx` is given, the return type is actually `Map<unknown, unknown>`,
       * but TypeScript won't allow widening the signature of a child method.
       */
      toJSON(_, ctx) {
        if (!ctx)
          return super.toJSON(_);
        const map = /* @__PURE__ */ new Map();
        if (ctx?.onCreate)
          ctx.onCreate(map);
        for (const pair of this.items) {
          let key, value;
          if (identity.isPair(pair)) {
            key = toJS.toJS(pair.key, "", ctx);
            value = toJS.toJS(pair.value, key, ctx);
          } else {
            key = toJS.toJS(pair, "", ctx);
          }
          if (map.has(key))
            throw new Error("Ordered maps must not include duplicate keys");
          map.set(key, value);
        }
        return map;
      }
      static from(schema, iterable, ctx) {
        const pairs$1 = pairs.createPairs(schema, iterable, ctx);
        const omap2 = new this();
        omap2.items = pairs$1.items;
        return omap2;
      }
    };
    YAMLOMap.tag = "tag:yaml.org,2002:omap";
    var omap = {
      collection: "seq",
      identify: (value) => value instanceof Map,
      nodeClass: YAMLOMap,
      default: false,
      tag: "tag:yaml.org,2002:omap",
      resolve(seq, onError) {
        const pairs$1 = pairs.resolvePairs(seq, onError);
        const seenKeys = [];
        for (const { key } of pairs$1.items) {
          if (identity.isScalar(key)) {
            if (seenKeys.includes(key.value)) {
              onError(`Ordered maps must not include duplicate keys: ${key.value}`);
            } else {
              seenKeys.push(key.value);
            }
          }
        }
        return Object.assign(new YAMLOMap(), pairs$1);
      },
      createNode: (schema, iterable, ctx) => YAMLOMap.from(schema, iterable, ctx)
    };
    exports.YAMLOMap = YAMLOMap;
    exports.omap = omap;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/bool.js
var require_bool2 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/bool.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    function boolStringify({ value, source }, ctx) {
      const boolObj = value ? trueTag : falseTag;
      if (source && boolObj.test.test(source))
        return source;
      return value ? ctx.options.trueStr : ctx.options.falseStr;
    }
    var trueTag = {
      identify: (value) => value === true,
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:Y|y|[Yy]es|YES|[Tt]rue|TRUE|[Oo]n|ON)$/,
      resolve: () => new Scalar.Scalar(true),
      stringify: boolStringify
    };
    var falseTag = {
      identify: (value) => value === false,
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:N|n|[Nn]o|NO|[Ff]alse|FALSE|[Oo]ff|OFF)$/,
      resolve: () => new Scalar.Scalar(false),
      stringify: boolStringify
    };
    exports.falseTag = falseTag;
    exports.trueTag = trueTag;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/float.js
var require_float2 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/float.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var stringifyNumber = require_stringifyNumber();
    var floatNaN = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
      resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
      stringify: stringifyNumber.stringifyNumber
    };
    var floatExp = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "EXP",
      test: /^[-+]?(?:[0-9][0-9_]*)?(?:\.[0-9_]*)?[eE][-+]?[0-9]+$/,
      resolve: (str) => parseFloat(str.replace(/_/g, "")),
      stringify(node) {
        const num = Number(node.value);
        return isFinite(num) ? num.toExponential() : stringifyNumber.stringifyNumber(node);
      }
    };
    var float = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^[-+]?(?:[0-9][0-9_]*)?\.[0-9_]*$/,
      resolve(str) {
        const node = new Scalar.Scalar(parseFloat(str.replace(/_/g, "")));
        const dot = str.indexOf(".");
        if (dot !== -1) {
          const f = str.substring(dot + 1).replace(/_/g, "");
          if (f[f.length - 1] === "0")
            node.minFractionDigits = f.length;
        }
        return node;
      },
      stringify: stringifyNumber.stringifyNumber
    };
    exports.float = float;
    exports.floatExp = floatExp;
    exports.floatNaN = floatNaN;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/int.js
var require_int2 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/int.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
    function intResolve(str, offset, radix, { intAsBigInt }) {
      const sign = str[0];
      if (sign === "-" || sign === "+")
        offset += 1;
      str = str.substring(offset).replace(/_/g, "");
      if (intAsBigInt) {
        switch (radix) {
          case 2:
            str = `0b${str}`;
            break;
          case 8:
            str = `0o${str}`;
            break;
          case 16:
            str = `0x${str}`;
            break;
        }
        const n2 = BigInt(str);
        return sign === "-" ? BigInt(-1) * n2 : n2;
      }
      const n = parseInt(str, radix);
      return sign === "-" ? -1 * n : n;
    }
    function intStringify(node, radix, prefix) {
      const { value } = node;
      if (intIdentify(value)) {
        const str = value.toString(radix);
        return value < 0 ? "-" + prefix + str.substr(1) : prefix + str;
      }
      return stringifyNumber.stringifyNumber(node);
    }
    var intBin = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "BIN",
      test: /^[-+]?0b[0-1_]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 2, opt),
      stringify: (node) => intStringify(node, 2, "0b")
    };
    var intOct = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "OCT",
      test: /^[-+]?0[0-7_]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 1, 8, opt),
      stringify: (node) => intStringify(node, 8, "0")
    };
    var int = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      test: /^[-+]?[0-9][0-9_]*$/,
      resolve: (str, _onError, opt) => intResolve(str, 0, 10, opt),
      stringify: stringifyNumber.stringifyNumber
    };
    var intHex = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "HEX",
      test: /^[-+]?0x[0-9a-fA-F_]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 16, opt),
      stringify: (node) => intStringify(node, 16, "0x")
    };
    exports.int = int;
    exports.intBin = intBin;
    exports.intHex = intHex;
    exports.intOct = intOct;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/set.js
var require_set = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/set.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var YAMLSet = class _YAMLSet extends YAMLMap.YAMLMap {
      constructor(schema) {
        super(schema);
        this.tag = _YAMLSet.tag;
      }
      add(key) {
        let pair;
        if (identity.isPair(key))
          pair = key;
        else if (key && typeof key === "object" && "key" in key && "value" in key && key.value === null)
          pair = new Pair.Pair(key.key, null);
        else
          pair = new Pair.Pair(key, null);
        const prev = YAMLMap.findPair(this.items, pair.key);
        if (!prev)
          this.items.push(pair);
      }
      /**
       * If `keepPair` is `true`, returns the Pair matching `key`.
       * Otherwise, returns the value of that Pair's key.
       */
      get(key, keepPair) {
        const pair = YAMLMap.findPair(this.items, key);
        return !keepPair && identity.isPair(pair) ? identity.isScalar(pair.key) ? pair.key.value : pair.key : pair;
      }
      set(key, value) {
        if (typeof value !== "boolean")
          throw new Error(`Expected boolean value for set(key, value) in a YAML set, not ${typeof value}`);
        const prev = YAMLMap.findPair(this.items, key);
        if (prev && !value) {
          this.items.splice(this.items.indexOf(prev), 1);
        } else if (!prev && value) {
          this.items.push(new Pair.Pair(key));
        }
      }
      toJSON(_, ctx) {
        return super.toJSON(_, ctx, Set);
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        if (this.hasAllNullValues(true))
          return super.toString(Object.assign({}, ctx, { allNullValues: true }), onComment, onChompKeep);
        else
          throw new Error("Set items must all have null values");
      }
      static from(schema, iterable, ctx) {
        const { replacer } = ctx;
        const set2 = new this(schema);
        if (iterable && Symbol.iterator in Object(iterable))
          for (let value of iterable) {
            if (typeof replacer === "function")
              value = replacer.call(iterable, value, value);
            set2.items.push(Pair.createPair(value, null, ctx));
          }
        return set2;
      }
    };
    YAMLSet.tag = "tag:yaml.org,2002:set";
    var set = {
      collection: "map",
      identify: (value) => value instanceof Set,
      nodeClass: YAMLSet,
      default: false,
      tag: "tag:yaml.org,2002:set",
      createNode: (schema, iterable, ctx) => YAMLSet.from(schema, iterable, ctx),
      resolve(map, onError) {
        if (identity.isMap(map)) {
          if (map.hasAllNullValues(true))
            return Object.assign(new YAMLSet(), map);
          else
            onError("Set items must all have null values");
        } else
          onError("Expected a mapping for this tag");
        return map;
      }
    };
    exports.YAMLSet = YAMLSet;
    exports.set = set;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/timestamp.js
var require_timestamp = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/timestamp.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    function parseSexagesimal(str, asBigInt) {
      const sign = str[0];
      const parts = sign === "-" || sign === "+" ? str.substring(1) : str;
      const num = (n) => asBigInt ? BigInt(n) : Number(n);
      const res = parts.replace(/_/g, "").split(":").reduce((res2, p) => res2 * num(60) + num(p), num(0));
      return sign === "-" ? num(-1) * res : res;
    }
    function stringifySexagesimal(node) {
      let { value } = node;
      let num = (n) => n;
      if (typeof value === "bigint")
        num = (n) => BigInt(n);
      else if (isNaN(value) || !isFinite(value))
        return stringifyNumber.stringifyNumber(node);
      let sign = "";
      if (value < 0) {
        sign = "-";
        value *= num(-1);
      }
      const _60 = num(60);
      const parts = [value % _60];
      if (value < 60) {
        parts.unshift(0);
      } else {
        value = (value - parts[0]) / _60;
        parts.unshift(value % _60);
        if (value >= 60) {
          value = (value - parts[0]) / _60;
          parts.unshift(value);
        }
      }
      return sign + parts.map((n) => String(n).padStart(2, "0")).join(":").replace(/000000\d*$/, "");
    }
    var intTime = {
      identify: (value) => typeof value === "bigint" || Number.isInteger(value),
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "TIME",
      test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+$/,
      resolve: (str, _onError, { intAsBigInt }) => parseSexagesimal(str, intAsBigInt),
      stringify: stringifySexagesimal
    };
    var floatTime = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "TIME",
      test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\.[0-9_]*$/,
      resolve: (str) => parseSexagesimal(str, false),
      stringify: stringifySexagesimal
    };
    var timestamp = {
      identify: (value) => value instanceof Date,
      default: true,
      tag: "tag:yaml.org,2002:timestamp",
      // If the time zone is omitted, the timestamp is assumed to be specified in UTC. The time part
      // may be omitted altogether, resulting in a date format. In such a case, the time part is
      // assumed to be 00:00:00Z (start of day, UTC).
      test: RegExp("^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})(?:(?:t|T|[ \\t]+)([0-9]{1,2}):([0-9]{1,2}):([0-9]{1,2}(\\.[0-9]+)?)(?:[ \\t]*(Z|[-+][012]?[0-9](?::[0-9]{2})?))?)?$"),
      resolve(str) {
        const match = str.match(timestamp.test);
        if (!match)
          throw new Error("!!timestamp expects a date, starting with yyyy-mm-dd");
        const [, year, month, day, hour, minute, second] = match.map(Number);
        const millisec = match[7] ? Number((match[7] + "00").substr(1, 3)) : 0;
        let date = Date.UTC(year, month - 1, day, hour || 0, minute || 0, second || 0, millisec);
        const tz = match[8];
        if (tz && tz !== "Z") {
          let d = parseSexagesimal(tz, false);
          if (Math.abs(d) < 30)
            d *= 60;
          date -= 6e4 * d;
        }
        return new Date(date);
      },
      stringify: ({ value }) => value?.toISOString().replace(/(T00:00:00)?\.000Z$/, "") ?? ""
    };
    exports.floatTime = floatTime;
    exports.intTime = intTime;
    exports.timestamp = timestamp;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/schema.js
var require_schema3 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/schema.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var binary = require_binary();
    var bool = require_bool2();
    var float = require_float2();
    var int = require_int2();
    var merge = require_merge();
    var omap = require_omap();
    var pairs = require_pairs();
    var set = require_set();
    var timestamp = require_timestamp();
    var schema = [
      map.map,
      seq.seq,
      string.string,
      _null.nullTag,
      bool.trueTag,
      bool.falseTag,
      int.intBin,
      int.intOct,
      int.int,
      int.intHex,
      float.floatNaN,
      float.floatExp,
      float.float,
      binary.binary,
      merge.merge,
      omap.omap,
      pairs.pairs,
      set.set,
      timestamp.intTime,
      timestamp.floatTime,
      timestamp.timestamp
    ];
    exports.schema = schema;
  }
});

// node_modules/yaml/dist/schema/tags.js
var require_tags = __commonJS({
  "node_modules/yaml/dist/schema/tags.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var bool = require_bool();
    var float = require_float();
    var int = require_int();
    var schema = require_schema();
    var schema$1 = require_schema2();
    var binary = require_binary();
    var merge = require_merge();
    var omap = require_omap();
    var pairs = require_pairs();
    var schema$2 = require_schema3();
    var set = require_set();
    var timestamp = require_timestamp();
    var schemas = /* @__PURE__ */ new Map([
      ["core", schema.schema],
      ["failsafe", [map.map, seq.seq, string.string]],
      ["json", schema$1.schema],
      ["yaml11", schema$2.schema],
      ["yaml-1.1", schema$2.schema]
    ]);
    var tagsByName = {
      binary: binary.binary,
      bool: bool.boolTag,
      float: float.float,
      floatExp: float.floatExp,
      floatNaN: float.floatNaN,
      floatTime: timestamp.floatTime,
      int: int.int,
      intHex: int.intHex,
      intOct: int.intOct,
      intTime: timestamp.intTime,
      map: map.map,
      merge: merge.merge,
      null: _null.nullTag,
      omap: omap.omap,
      pairs: pairs.pairs,
      seq: seq.seq,
      set: set.set,
      timestamp: timestamp.timestamp
    };
    var coreKnownTags = {
      "tag:yaml.org,2002:binary": binary.binary,
      "tag:yaml.org,2002:merge": merge.merge,
      "tag:yaml.org,2002:omap": omap.omap,
      "tag:yaml.org,2002:pairs": pairs.pairs,
      "tag:yaml.org,2002:set": set.set,
      "tag:yaml.org,2002:timestamp": timestamp.timestamp
    };
    function getTags(customTags, schemaName, addMergeTag) {
      const schemaTags = schemas.get(schemaName);
      if (schemaTags && !customTags) {
        return addMergeTag && !schemaTags.includes(merge.merge) ? schemaTags.concat(merge.merge) : schemaTags.slice();
      }
      let tags = schemaTags;
      if (!tags) {
        if (Array.isArray(customTags))
          tags = [];
        else {
          const keys = Array.from(schemas.keys()).filter((key) => key !== "yaml11").map((key) => JSON.stringify(key)).join(", ");
          throw new Error(`Unknown schema "${schemaName}"; use one of ${keys} or define customTags array`);
        }
      }
      if (Array.isArray(customTags)) {
        for (const tag of customTags)
          tags = tags.concat(tag);
      } else if (typeof customTags === "function") {
        tags = customTags(tags.slice());
      }
      if (addMergeTag)
        tags = tags.concat(merge.merge);
      return tags.reduce((tags2, tag) => {
        const tagObj = typeof tag === "string" ? tagsByName[tag] : tag;
        if (!tagObj) {
          const tagName = JSON.stringify(tag);
          const keys = Object.keys(tagsByName).map((key) => JSON.stringify(key)).join(", ");
          throw new Error(`Unknown custom tag ${tagName}; use one of ${keys}`);
        }
        if (!tags2.includes(tagObj))
          tags2.push(tagObj);
        return tags2;
      }, []);
    }
    exports.coreKnownTags = coreKnownTags;
    exports.getTags = getTags;
  }
});

// node_modules/yaml/dist/schema/Schema.js
var require_Schema = __commonJS({
  "node_modules/yaml/dist/schema/Schema.js"(exports) {
    "use strict";
    var identity = require_identity();
    var map = require_map();
    var seq = require_seq();
    var string = require_string();
    var tags = require_tags();
    var sortMapEntriesByKey = (a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
    var Schema = class _Schema {
      constructor({ compat, customTags, merge, resolveKnownTags, schema, sortMapEntries, toStringDefaults }) {
        this.compat = Array.isArray(compat) ? tags.getTags(compat, "compat") : compat ? tags.getTags(null, compat) : null;
        this.name = typeof schema === "string" && schema || "core";
        this.knownTags = resolveKnownTags ? tags.coreKnownTags : {};
        this.tags = tags.getTags(customTags, this.name, merge);
        this.toStringOptions = toStringDefaults ?? null;
        Object.defineProperty(this, identity.MAP, { value: map.map });
        Object.defineProperty(this, identity.SCALAR, { value: string.string });
        Object.defineProperty(this, identity.SEQ, { value: seq.seq });
        this.sortMapEntries = typeof sortMapEntries === "function" ? sortMapEntries : sortMapEntries === true ? sortMapEntriesByKey : null;
      }
      clone() {
        const copy = Object.create(_Schema.prototype, Object.getOwnPropertyDescriptors(this));
        copy.tags = this.tags.slice();
        return copy;
      }
    };
    exports.Schema = Schema;
  }
});

// node_modules/yaml/dist/stringify/stringifyDocument.js
var require_stringifyDocument = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyDocument.js"(exports) {
    "use strict";
    var identity = require_identity();
    var stringify = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyDocument(doc, options) {
      const lines = [];
      let hasDirectives = options.directives === true;
      if (options.directives !== false && doc.directives) {
        const dir = doc.directives.toString(doc);
        if (dir) {
          lines.push(dir);
          hasDirectives = true;
        } else if (doc.directives.docStart)
          hasDirectives = true;
      }
      if (hasDirectives)
        lines.push("---");
      const ctx = stringify.createStringifyContext(doc, options);
      const { commentString } = ctx.options;
      if (doc.commentBefore) {
        if (lines.length !== 1)
          lines.unshift("");
        const cs = commentString(doc.commentBefore);
        lines.unshift(stringifyComment.indentComment(cs, ""));
      }
      let chompKeep = false;
      let contentComment = null;
      if (doc.contents) {
        if (identity.isNode(doc.contents)) {
          if (doc.contents.spaceBefore && hasDirectives)
            lines.push("");
          if (doc.contents.commentBefore) {
            const cs = commentString(doc.contents.commentBefore);
            lines.push(stringifyComment.indentComment(cs, ""));
          }
          ctx.forceBlockIndent = !!doc.comment;
          contentComment = doc.contents.comment;
        }
        const onChompKeep = contentComment ? void 0 : () => chompKeep = true;
        let body = stringify.stringify(doc.contents, ctx, () => contentComment = null, onChompKeep);
        if (contentComment)
          body += stringifyComment.lineComment(body, "", commentString(contentComment));
        if ((body[0] === "|" || body[0] === ">") && lines[lines.length - 1] === "---") {
          lines[lines.length - 1] = `--- ${body}`;
        } else
          lines.push(body);
      } else {
        lines.push(stringify.stringify(doc.contents, ctx));
      }
      if (doc.directives?.docEnd) {
        if (doc.comment) {
          const cs = commentString(doc.comment);
          if (cs.includes("\n")) {
            lines.push("...");
            lines.push(stringifyComment.indentComment(cs, ""));
          } else {
            lines.push(`... ${cs}`);
          }
        } else {
          lines.push("...");
        }
      } else {
        let dc = doc.comment;
        if (dc && chompKeep)
          dc = dc.replace(/^\n+/, "");
        if (dc) {
          if ((!chompKeep || contentComment) && lines[lines.length - 1] !== "")
            lines.push("");
          lines.push(stringifyComment.indentComment(commentString(dc), ""));
        }
      }
      return lines.join("\n") + "\n";
    }
    exports.stringifyDocument = stringifyDocument;
  }
});

// node_modules/yaml/dist/doc/Document.js
var require_Document = __commonJS({
  "node_modules/yaml/dist/doc/Document.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var Collection = require_Collection();
    var identity = require_identity();
    var Pair = require_Pair();
    var toJS = require_toJS();
    var Schema = require_Schema();
    var stringifyDocument = require_stringifyDocument();
    var anchors = require_anchors();
    var applyReviver = require_applyReviver();
    var createNode = require_createNode();
    var directives = require_directives();
    var Document2 = class _Document {
      constructor(value, replacer, options) {
        this.commentBefore = null;
        this.comment = null;
        this.errors = [];
        this.warnings = [];
        Object.defineProperty(this, identity.NODE_TYPE, { value: identity.DOC });
        let _replacer = null;
        if (typeof replacer === "function" || Array.isArray(replacer)) {
          _replacer = replacer;
        } else if (options === void 0 && replacer) {
          options = replacer;
          replacer = void 0;
        }
        const opt = Object.assign({
          intAsBigInt: false,
          keepSourceTokens: false,
          logLevel: "warn",
          prettyErrors: true,
          strict: true,
          stringKeys: false,
          uniqueKeys: true,
          version: "1.2"
        }, options);
        this.options = opt;
        let { version } = opt;
        if (options?._directives) {
          this.directives = options._directives.atDocument();
          if (this.directives.yaml.explicit)
            version = this.directives.yaml.version;
        } else
          this.directives = new directives.Directives({ version });
        this.setSchema(version, options);
        this.contents = value === void 0 ? null : this.createNode(value, _replacer, options);
      }
      /**
       * Create a deep copy of this Document and its contents.
       *
       * Custom Node values that inherit from `Object` still refer to their original instances.
       */
      clone() {
        const copy = Object.create(_Document.prototype, {
          [identity.NODE_TYPE]: { value: identity.DOC }
        });
        copy.commentBefore = this.commentBefore;
        copy.comment = this.comment;
        copy.errors = this.errors.slice();
        copy.warnings = this.warnings.slice();
        copy.options = Object.assign({}, this.options);
        if (this.directives)
          copy.directives = this.directives.clone();
        copy.schema = this.schema.clone();
        copy.contents = identity.isNode(this.contents) ? this.contents.clone(copy.schema) : this.contents;
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /** Adds a value to the document. */
      add(value) {
        if (assertCollection(this.contents))
          this.contents.add(value);
      }
      /** Adds a value to the document. */
      addIn(path, value) {
        if (assertCollection(this.contents))
          this.contents.addIn(path, value);
      }
      /**
       * Create a new `Alias` node, ensuring that the target `node` has the required anchor.
       *
       * If `node` already has an anchor, `name` is ignored.
       * Otherwise, the `node.anchor` value will be set to `name`,
       * or if an anchor with that name is already present in the document,
       * `name` will be used as a prefix for a new unique anchor.
       * If `name` is undefined, the generated anchor will use 'a' as a prefix.
       */
      createAlias(node, name) {
        if (!node.anchor) {
          const prev = anchors.anchorNames(this);
          node.anchor = // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
          !name || prev.has(name) ? anchors.findNewAnchor(name || "a", prev) : name;
        }
        return new Alias.Alias(node.anchor);
      }
      createNode(value, replacer, options) {
        let _replacer = void 0;
        if (typeof replacer === "function") {
          value = replacer.call({ "": value }, "", value);
          _replacer = replacer;
        } else if (Array.isArray(replacer)) {
          const keyToStr = (v) => typeof v === "number" || v instanceof String || v instanceof Number;
          const asStr = replacer.filter(keyToStr).map(String);
          if (asStr.length > 0)
            replacer = replacer.concat(asStr);
          _replacer = replacer;
        } else if (options === void 0 && replacer) {
          options = replacer;
          replacer = void 0;
        }
        const { aliasDuplicateObjects, anchorPrefix, flow, keepUndefined, onTagObj, tag } = options ?? {};
        const { onAnchor, setAnchors, sourceObjects } = anchors.createNodeAnchors(
          this,
          // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
          anchorPrefix || "a"
        );
        const ctx = {
          aliasDuplicateObjects: aliasDuplicateObjects ?? true,
          keepUndefined: keepUndefined ?? false,
          onAnchor,
          onTagObj,
          replacer: _replacer,
          schema: this.schema,
          sourceObjects
        };
        const node = createNode.createNode(value, tag, ctx);
        if (flow && identity.isCollection(node))
          node.flow = true;
        setAnchors();
        return node;
      }
      /**
       * Convert a key and a value into a `Pair` using the current schema,
       * recursively wrapping all values as `Scalar` or `Collection` nodes.
       */
      createPair(key, value, options = {}) {
        const k = this.createNode(key, null, options);
        const v = this.createNode(value, null, options);
        return new Pair.Pair(k, v);
      }
      /**
       * Removes a value from the document.
       * @returns `true` if the item was found and removed.
       */
      delete(key) {
        return assertCollection(this.contents) ? this.contents.delete(key) : false;
      }
      /**
       * Removes a value from the document.
       * @returns `true` if the item was found and removed.
       */
      deleteIn(path) {
        if (Collection.isEmptyPath(path)) {
          if (this.contents == null)
            return false;
          this.contents = null;
          return true;
        }
        return assertCollection(this.contents) ? this.contents.deleteIn(path) : false;
      }
      /**
       * Returns item at `key`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      get(key, keepScalar) {
        return identity.isCollection(this.contents) ? this.contents.get(key, keepScalar) : void 0;
      }
      /**
       * Returns item at `path`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      getIn(path, keepScalar) {
        if (Collection.isEmptyPath(path))
          return !keepScalar && identity.isScalar(this.contents) ? this.contents.value : this.contents;
        return identity.isCollection(this.contents) ? this.contents.getIn(path, keepScalar) : void 0;
      }
      /**
       * Checks if the document includes a value with the key `key`.
       */
      has(key) {
        return identity.isCollection(this.contents) ? this.contents.has(key) : false;
      }
      /**
       * Checks if the document includes a value at `path`.
       */
      hasIn(path) {
        if (Collection.isEmptyPath(path))
          return this.contents !== void 0;
        return identity.isCollection(this.contents) ? this.contents.hasIn(path) : false;
      }
      /**
       * Sets a value in this document. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      set(key, value) {
        if (this.contents == null) {
          this.contents = Collection.collectionFromPath(this.schema, [key], value);
        } else if (assertCollection(this.contents)) {
          this.contents.set(key, value);
        }
      }
      /**
       * Sets a value in this document. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      setIn(path, value) {
        if (Collection.isEmptyPath(path)) {
          this.contents = value;
        } else if (this.contents == null) {
          this.contents = Collection.collectionFromPath(this.schema, Array.from(path), value);
        } else if (assertCollection(this.contents)) {
          this.contents.setIn(path, value);
        }
      }
      /**
       * Change the YAML version and schema used by the document.
       * A `null` version disables support for directives, explicit tags, anchors, and aliases.
       * It also requires the `schema` option to be given as a `Schema` instance value.
       *
       * Overrides all previously set schema options.
       */
      setSchema(version, options = {}) {
        if (typeof version === "number")
          version = String(version);
        let opt;
        switch (version) {
          case "1.1":
            if (this.directives)
              this.directives.yaml.version = "1.1";
            else
              this.directives = new directives.Directives({ version: "1.1" });
            opt = { resolveKnownTags: false, schema: "yaml-1.1" };
            break;
          case "1.2":
          case "next":
            if (this.directives)
              this.directives.yaml.version = version;
            else
              this.directives = new directives.Directives({ version });
            opt = { resolveKnownTags: true, schema: "core" };
            break;
          case null:
            if (this.directives)
              delete this.directives;
            opt = null;
            break;
          default: {
            const sv = JSON.stringify(version);
            throw new Error(`Expected '1.1', '1.2' or null as first argument, but found: ${sv}`);
          }
        }
        if (options.schema instanceof Object)
          this.schema = options.schema;
        else if (opt)
          this.schema = new Schema.Schema(Object.assign(opt, options));
        else
          throw new Error(`With a null YAML version, the { schema: Schema } option is required`);
      }
      // json & jsonArg are only used from toJSON()
      toJS({ json, jsonArg, mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
        const ctx = {
          anchors: /* @__PURE__ */ new Map(),
          doc: this,
          keep: !json,
          mapAsMap: mapAsMap === true,
          mapKeyWarned: false,
          maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
        };
        const res = toJS.toJS(this.contents, jsonArg ?? "", ctx);
        if (typeof onAnchor === "function")
          for (const { count, res: res2 } of ctx.anchors.values())
            onAnchor(res2, count);
        return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
      }
      /**
       * A JSON representation of the document `contents`.
       *
       * @param jsonArg Used by `JSON.stringify` to indicate the array index or
       *   property name.
       */
      toJSON(jsonArg, onAnchor) {
        return this.toJS({ json: true, jsonArg, mapAsMap: false, onAnchor });
      }
      /** A YAML representation of the document. */
      toString(options = {}) {
        if (this.errors.length > 0)
          throw new Error("Document with errors cannot be stringified");
        if ("indent" in options && (!Number.isInteger(options.indent) || Number(options.indent) <= 0)) {
          const s = JSON.stringify(options.indent);
          throw new Error(`"indent" option must be a positive integer, not ${s}`);
        }
        return stringifyDocument.stringifyDocument(this, options);
      }
    };
    function assertCollection(contents) {
      if (identity.isCollection(contents))
        return true;
      throw new Error("Expected a YAML collection as document contents");
    }
    exports.Document = Document2;
  }
});

// node_modules/yaml/dist/errors.js
var require_errors = __commonJS({
  "node_modules/yaml/dist/errors.js"(exports) {
    "use strict";
    var YAMLError = class extends Error {
      constructor(name, pos, code, message) {
        super();
        this.name = name;
        this.code = code;
        this.message = message;
        this.pos = pos;
      }
    };
    var YAMLParseError2 = class extends YAMLError {
      constructor(pos, code, message) {
        super("YAMLParseError", pos, code, message);
      }
    };
    var YAMLWarning = class extends YAMLError {
      constructor(pos, code, message) {
        super("YAMLWarning", pos, code, message);
      }
    };
    var prettifyError = (src, lc) => (error) => {
      if (error.pos[0] === -1)
        return;
      error.linePos = error.pos.map((pos) => lc.linePos(pos));
      const { line, col } = error.linePos[0];
      error.message += ` at line ${line}, column ${col}`;
      let ci = col - 1;
      let lineStr = src.substring(lc.lineStarts[line - 1], lc.lineStarts[line]).replace(/[\n\r]+$/, "");
      if (ci >= 60 && lineStr.length > 80) {
        const trimStart = Math.min(ci - 39, lineStr.length - 79);
        lineStr = "\u2026" + lineStr.substring(trimStart);
        ci -= trimStart - 1;
      }
      if (lineStr.length > 80)
        lineStr = lineStr.substring(0, 79) + "\u2026";
      if (line > 1 && /^ *$/.test(lineStr.substring(0, ci))) {
        let prev = src.substring(lc.lineStarts[line - 2], lc.lineStarts[line - 1]);
        if (prev.length > 80)
          prev = prev.substring(0, 79) + "\u2026\n";
        lineStr = prev + lineStr;
      }
      if (/[^ ]/.test(lineStr)) {
        let count = 1;
        const end = error.linePos[1];
        if (end?.line === line && end.col > col) {
          count = Math.max(1, Math.min(end.col - col, 80 - ci));
        }
        const pointer = " ".repeat(ci) + "^".repeat(count);
        error.message += `:

${lineStr}
${pointer}
`;
      }
    };
    exports.YAMLError = YAMLError;
    exports.YAMLParseError = YAMLParseError2;
    exports.YAMLWarning = YAMLWarning;
    exports.prettifyError = prettifyError;
  }
});

// node_modules/yaml/dist/compose/resolve-props.js
var require_resolve_props = __commonJS({
  "node_modules/yaml/dist/compose/resolve-props.js"(exports) {
    "use strict";
    function resolveProps(tokens, { flow, indicator, next, offset, onError, parentIndent, startOnNewline }) {
      let spaceBefore = false;
      let atNewline = startOnNewline;
      let hasSpace = startOnNewline;
      let comment = "";
      let commentSep = "";
      let hasNewline = false;
      let reqSpace = false;
      let tab = null;
      let anchor = null;
      let tag = null;
      let newlineAfterProp = null;
      let comma = null;
      let found = null;
      let start = null;
      for (const token of tokens) {
        if (reqSpace) {
          if (token.type !== "space" && token.type !== "newline" && token.type !== "comma")
            onError(token.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
          reqSpace = false;
        }
        if (tab) {
          if (atNewline && token.type !== "comment" && token.type !== "newline") {
            onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
          }
          tab = null;
        }
        switch (token.type) {
          case "space":
            if (!flow && (indicator !== "doc-start" || next?.type !== "flow-collection") && token.source.includes("	")) {
              tab = token;
            }
            hasSpace = true;
            break;
          case "comment": {
            if (!hasSpace)
              onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
            const cb = token.source.substring(1) || " ";
            if (!comment)
              comment = cb;
            else
              comment += commentSep + cb;
            commentSep = "";
            atNewline = false;
            break;
          }
          case "newline":
            if (atNewline) {
              if (comment)
                comment += token.source;
              else if (!found || indicator !== "seq-item-ind")
                spaceBefore = true;
            } else
              commentSep += token.source;
            atNewline = true;
            hasNewline = true;
            if (anchor || tag)
              newlineAfterProp = token;
            hasSpace = true;
            break;
          case "anchor":
            if (anchor)
              onError(token, "MULTIPLE_ANCHORS", "A node can have at most one anchor");
            if (token.source.endsWith(":"))
              onError(token.offset + token.source.length - 1, "BAD_ALIAS", "Anchor ending in : is ambiguous", true);
            anchor = token;
            start ?? (start = token.offset);
            atNewline = false;
            hasSpace = false;
            reqSpace = true;
            break;
          case "tag": {
            if (tag)
              onError(token, "MULTIPLE_TAGS", "A node can have at most one tag");
            tag = token;
            start ?? (start = token.offset);
            atNewline = false;
            hasSpace = false;
            reqSpace = true;
            break;
          }
          case indicator:
            if (anchor || tag)
              onError(token, "BAD_PROP_ORDER", `Anchors and tags must be after the ${token.source} indicator`);
            if (found)
              onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.source} in ${flow ?? "collection"}`);
            found = token;
            atNewline = indicator === "seq-item-ind" || indicator === "explicit-key-ind";
            hasSpace = false;
            break;
          case "comma":
            if (flow) {
              if (comma)
                onError(token, "UNEXPECTED_TOKEN", `Unexpected , in ${flow}`);
              comma = token;
              atNewline = false;
              hasSpace = false;
              break;
            }
          // else fallthrough
          default:
            onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.type} token`);
            atNewline = false;
            hasSpace = false;
        }
      }
      const last = tokens[tokens.length - 1];
      const end = last ? last.offset + last.source.length : offset;
      if (reqSpace && next && next.type !== "space" && next.type !== "newline" && next.type !== "comma" && (next.type !== "scalar" || next.source !== "")) {
        onError(next.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
      }
      if (tab && (atNewline && tab.indent <= parentIndent || next?.type === "block-map" || next?.type === "block-seq"))
        onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
      return {
        comma,
        found,
        spaceBefore,
        comment,
        hasNewline,
        anchor,
        tag,
        newlineAfterProp,
        end,
        start: start ?? end
      };
    }
    exports.resolveProps = resolveProps;
  }
});

// node_modules/yaml/dist/compose/util-contains-newline.js
var require_util_contains_newline = __commonJS({
  "node_modules/yaml/dist/compose/util-contains-newline.js"(exports) {
    "use strict";
    function containsNewline(key) {
      if (!key)
        return null;
      switch (key.type) {
        case "alias":
        case "scalar":
        case "double-quoted-scalar":
        case "single-quoted-scalar":
          if (key.source.includes("\n"))
            return true;
          if (key.end) {
            for (const st of key.end)
              if (st.type === "newline")
                return true;
          }
          return false;
        case "flow-collection":
          for (const it of key.items) {
            for (const st of it.start)
              if (st.type === "newline")
                return true;
            if (it.sep) {
              for (const st of it.sep)
                if (st.type === "newline")
                  return true;
            }
            if (containsNewline(it.key) || containsNewline(it.value))
              return true;
          }
          return false;
        default:
          return true;
      }
    }
    exports.containsNewline = containsNewline;
  }
});

// node_modules/yaml/dist/compose/util-flow-indent-check.js
var require_util_flow_indent_check = __commonJS({
  "node_modules/yaml/dist/compose/util-flow-indent-check.js"(exports) {
    "use strict";
    var utilContainsNewline = require_util_contains_newline();
    function flowIndentCheck(indent, fc, onError) {
      if (fc?.type === "flow-collection") {
        const end = fc.end[0];
        if (end.indent === indent && (end.source === "]" || end.source === "}") && utilContainsNewline.containsNewline(fc)) {
          const msg = "Flow end indicator should be more indented than parent";
          onError(end, "BAD_INDENT", msg, true);
        }
      }
    }
    exports.flowIndentCheck = flowIndentCheck;
  }
});

// node_modules/yaml/dist/compose/util-map-includes.js
var require_util_map_includes = __commonJS({
  "node_modules/yaml/dist/compose/util-map-includes.js"(exports) {
    "use strict";
    var identity = require_identity();
    function mapIncludes(ctx, items, search2) {
      const { uniqueKeys } = ctx.options;
      if (uniqueKeys === false)
        return false;
      const isEqual = typeof uniqueKeys === "function" ? uniqueKeys : (a, b) => a === b || identity.isScalar(a) && identity.isScalar(b) && a.value === b.value;
      return items.some((pair) => isEqual(pair.key, search2));
    }
    exports.mapIncludes = mapIncludes;
  }
});

// node_modules/yaml/dist/compose/resolve-block-map.js
var require_resolve_block_map = __commonJS({
  "node_modules/yaml/dist/compose/resolve-block-map.js"(exports) {
    "use strict";
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var resolveProps = require_resolve_props();
    var utilContainsNewline = require_util_contains_newline();
    var utilFlowIndentCheck = require_util_flow_indent_check();
    var utilMapIncludes = require_util_map_includes();
    var startColMsg = "All mapping items must start at the same column";
    function resolveBlockMap({ composeNode, composeEmptyNode }, ctx, bm, onError, tag) {
      const NodeClass = tag?.nodeClass ?? YAMLMap.YAMLMap;
      const map = new NodeClass(ctx.schema);
      if (ctx.atRoot)
        ctx.atRoot = false;
      let offset = bm.offset;
      let commentEnd = null;
      for (const collItem of bm.items) {
        const { start, key, sep, value } = collItem;
        const keyProps = resolveProps.resolveProps(start, {
          indicator: "explicit-key-ind",
          next: key ?? sep?.[0],
          offset,
          onError,
          parentIndent: bm.indent,
          startOnNewline: true
        });
        const implicitKey = !keyProps.found;
        if (implicitKey) {
          if (key) {
            if (key.type === "block-seq")
              onError(offset, "BLOCK_AS_IMPLICIT_KEY", "A block sequence may not be used as an implicit map key");
            else if ("indent" in key && key.indent !== bm.indent)
              onError(offset, "BAD_INDENT", startColMsg);
          }
          if (!keyProps.anchor && !keyProps.tag && !sep) {
            commentEnd = keyProps.end;
            if (keyProps.comment) {
              if (map.comment)
                map.comment += "\n" + keyProps.comment;
              else
                map.comment = keyProps.comment;
            }
            continue;
          }
          if (keyProps.newlineAfterProp || utilContainsNewline.containsNewline(key)) {
            onError(key ?? start[start.length - 1], "MULTILINE_IMPLICIT_KEY", "Implicit keys need to be on a single line");
          }
        } else if (keyProps.found?.indent !== bm.indent) {
          onError(offset, "BAD_INDENT", startColMsg);
        }
        ctx.atKey = true;
        const keyStart = keyProps.end;
        const keyNode = key ? composeNode(ctx, key, keyProps, onError) : composeEmptyNode(ctx, keyStart, start, null, keyProps, onError);
        if (ctx.schema.compat)
          utilFlowIndentCheck.flowIndentCheck(bm.indent, key, onError);
        ctx.atKey = false;
        if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode))
          onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
        const valueProps = resolveProps.resolveProps(sep ?? [], {
          indicator: "map-value-ind",
          next: value,
          offset: keyNode.range[2],
          onError,
          parentIndent: bm.indent,
          startOnNewline: !key || key.type === "block-scalar"
        });
        offset = valueProps.end;
        if (valueProps.found) {
          if (implicitKey) {
            if (value?.type === "block-map" && !valueProps.hasNewline)
              onError(offset, "BLOCK_AS_IMPLICIT_KEY", "Nested mappings are not allowed in compact mappings");
            if (ctx.options.strict && keyProps.start < valueProps.found.offset - 1024)
              onError(keyNode.range, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit block mapping key");
          }
          const valueNode = value ? composeNode(ctx, value, valueProps, onError) : composeEmptyNode(ctx, offset, sep, null, valueProps, onError);
          if (ctx.schema.compat)
            utilFlowIndentCheck.flowIndentCheck(bm.indent, value, onError);
          offset = valueNode.range[2];
          const pair = new Pair.Pair(keyNode, valueNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          map.items.push(pair);
        } else {
          if (implicitKey)
            onError(keyNode.range, "MISSING_CHAR", "Implicit map keys need to be followed by map values");
          if (valueProps.comment) {
            if (keyNode.comment)
              keyNode.comment += "\n" + valueProps.comment;
            else
              keyNode.comment = valueProps.comment;
          }
          const pair = new Pair.Pair(keyNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          map.items.push(pair);
        }
      }
      if (commentEnd && commentEnd < offset)
        onError(commentEnd, "IMPOSSIBLE", "Map comment with trailing content");
      map.range = [bm.offset, offset, commentEnd ?? offset];
      return map;
    }
    exports.resolveBlockMap = resolveBlockMap;
  }
});

// node_modules/yaml/dist/compose/resolve-block-seq.js
var require_resolve_block_seq = __commonJS({
  "node_modules/yaml/dist/compose/resolve-block-seq.js"(exports) {
    "use strict";
    var YAMLSeq = require_YAMLSeq();
    var resolveProps = require_resolve_props();
    var utilFlowIndentCheck = require_util_flow_indent_check();
    function resolveBlockSeq({ composeNode, composeEmptyNode }, ctx, bs, onError, tag) {
      const NodeClass = tag?.nodeClass ?? YAMLSeq.YAMLSeq;
      const seq = new NodeClass(ctx.schema);
      if (ctx.atRoot)
        ctx.atRoot = false;
      if (ctx.atKey)
        ctx.atKey = false;
      let offset = bs.offset;
      let commentEnd = null;
      for (const { start, value } of bs.items) {
        const props = resolveProps.resolveProps(start, {
          indicator: "seq-item-ind",
          next: value,
          offset,
          onError,
          parentIndent: bs.indent,
          startOnNewline: true
        });
        if (!props.found) {
          if (props.anchor || props.tag || value) {
            if (value?.type === "block-seq")
              onError(props.end, "BAD_INDENT", "All sequence items must start at the same column");
            else
              onError(offset, "MISSING_CHAR", "Sequence item without - indicator");
          } else {
            commentEnd = props.end;
            if (props.comment)
              seq.comment = props.comment;
            continue;
          }
        }
        const node = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, start, null, props, onError);
        if (ctx.schema.compat)
          utilFlowIndentCheck.flowIndentCheck(bs.indent, value, onError);
        offset = node.range[2];
        seq.items.push(node);
      }
      seq.range = [bs.offset, offset, commentEnd ?? offset];
      return seq;
    }
    exports.resolveBlockSeq = resolveBlockSeq;
  }
});

// node_modules/yaml/dist/compose/resolve-end.js
var require_resolve_end = __commonJS({
  "node_modules/yaml/dist/compose/resolve-end.js"(exports) {
    "use strict";
    function resolveEnd(end, offset, reqSpace, onError) {
      let comment = "";
      if (end) {
        let hasSpace = false;
        let sep = "";
        for (const token of end) {
          const { source, type } = token;
          switch (type) {
            case "space":
              hasSpace = true;
              break;
            case "comment": {
              if (reqSpace && !hasSpace)
                onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
              const cb = source.substring(1) || " ";
              if (!comment)
                comment = cb;
              else
                comment += sep + cb;
              sep = "";
              break;
            }
            case "newline":
              if (comment)
                sep += source;
              hasSpace = true;
              break;
            default:
              onError(token, "UNEXPECTED_TOKEN", `Unexpected ${type} at node end`);
          }
          offset += source.length;
        }
      }
      return { comment, offset };
    }
    exports.resolveEnd = resolveEnd;
  }
});

// node_modules/yaml/dist/compose/resolve-flow-collection.js
var require_resolve_flow_collection = __commonJS({
  "node_modules/yaml/dist/compose/resolve-flow-collection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var resolveEnd = require_resolve_end();
    var resolveProps = require_resolve_props();
    var utilContainsNewline = require_util_contains_newline();
    var utilMapIncludes = require_util_map_includes();
    var blockMsg = "Block collections are not allowed within flow collections";
    var isBlock = (token) => token && (token.type === "block-map" || token.type === "block-seq");
    function resolveFlowCollection({ composeNode, composeEmptyNode }, ctx, fc, onError, tag) {
      const isMap4 = fc.start.source === "{";
      const fcName = isMap4 ? "flow map" : "flow sequence";
      const NodeClass = tag?.nodeClass ?? (isMap4 ? YAMLMap.YAMLMap : YAMLSeq.YAMLSeq);
      const coll = new NodeClass(ctx.schema);
      coll.flow = true;
      const atRoot = ctx.atRoot;
      if (atRoot)
        ctx.atRoot = false;
      if (ctx.atKey)
        ctx.atKey = false;
      let offset = fc.offset + fc.start.source.length;
      for (let i = 0; i < fc.items.length; ++i) {
        const collItem = fc.items[i];
        const { start, key, sep, value } = collItem;
        const props = resolveProps.resolveProps(start, {
          flow: fcName,
          indicator: "explicit-key-ind",
          next: key ?? sep?.[0],
          offset,
          onError,
          parentIndent: fc.indent,
          startOnNewline: false
        });
        if (!props.found) {
          if (!props.anchor && !props.tag && !sep && !value) {
            if (i === 0 && props.comma)
              onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
            else if (i < fc.items.length - 1)
              onError(props.start, "UNEXPECTED_TOKEN", `Unexpected empty item in ${fcName}`);
            if (props.comment) {
              if (coll.comment)
                coll.comment += "\n" + props.comment;
              else
                coll.comment = props.comment;
            }
            offset = props.end;
            continue;
          }
          if (!isMap4 && ctx.options.strict && utilContainsNewline.containsNewline(key))
            onError(
              key,
              // checked by containsNewline()
              "MULTILINE_IMPLICIT_KEY",
              "Implicit keys of flow sequence pairs need to be on a single line"
            );
        }
        if (i === 0) {
          if (props.comma)
            onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
        } else {
          if (!props.comma)
            onError(props.start, "MISSING_CHAR", `Missing , between ${fcName} items`);
          if (props.comment) {
            let prevItemComment = "";
            loop: for (const st of start) {
              switch (st.type) {
                case "comma":
                case "space":
                  break;
                case "comment":
                  prevItemComment = st.source.substring(1);
                  break loop;
                default:
                  break loop;
              }
            }
            if (prevItemComment) {
              let prev = coll.items[coll.items.length - 1];
              if (identity.isPair(prev))
                prev = prev.value ?? prev.key;
              if (prev.comment)
                prev.comment += "\n" + prevItemComment;
              else
                prev.comment = prevItemComment;
              props.comment = props.comment.substring(prevItemComment.length + 1);
            }
          }
        }
        if (!isMap4 && !sep && !props.found) {
          const valueNode = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, sep, null, props, onError);
          coll.items.push(valueNode);
          offset = valueNode.range[2];
          if (isBlock(value))
            onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
        } else {
          ctx.atKey = true;
          const keyStart = props.end;
          const keyNode = key ? composeNode(ctx, key, props, onError) : composeEmptyNode(ctx, keyStart, start, null, props, onError);
          if (isBlock(key))
            onError(keyNode.range, "BLOCK_IN_FLOW", blockMsg);
          ctx.atKey = false;
          const valueProps = resolveProps.resolveProps(sep ?? [], {
            flow: fcName,
            indicator: "map-value-ind",
            next: value,
            offset: keyNode.range[2],
            onError,
            parentIndent: fc.indent,
            startOnNewline: false
          });
          if (valueProps.found) {
            if (!isMap4 && !props.found && ctx.options.strict) {
              if (sep)
                for (const st of sep) {
                  if (st === valueProps.found)
                    break;
                  if (st.type === "newline") {
                    onError(st, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
                    break;
                  }
                }
              if (props.start < valueProps.found.offset - 1024)
                onError(valueProps.found, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit flow sequence key");
            }
          } else if (value) {
            if ("source" in value && value.source?.[0] === ":")
              onError(value, "MISSING_CHAR", `Missing space after : in ${fcName}`);
            else
              onError(valueProps.start, "MISSING_CHAR", `Missing , or : between ${fcName} items`);
          }
          const valueNode = value ? composeNode(ctx, value, valueProps, onError) : valueProps.found ? composeEmptyNode(ctx, valueProps.end, sep, null, valueProps, onError) : null;
          if (valueNode) {
            if (isBlock(value))
              onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
          } else if (valueProps.comment) {
            if (keyNode.comment)
              keyNode.comment += "\n" + valueProps.comment;
            else
              keyNode.comment = valueProps.comment;
          }
          const pair = new Pair.Pair(keyNode, valueNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          if (isMap4) {
            const map = coll;
            if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode))
              onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
            map.items.push(pair);
          } else {
            const map = new YAMLMap.YAMLMap(ctx.schema);
            map.flow = true;
            map.items.push(pair);
            const endRange = (valueNode ?? keyNode).range;
            map.range = [keyNode.range[0], endRange[1], endRange[2]];
            coll.items.push(map);
          }
          offset = valueNode ? valueNode.range[2] : valueProps.end;
        }
      }
      const expectedEnd = isMap4 ? "}" : "]";
      const [ce, ...ee] = fc.end;
      let cePos = offset;
      if (ce?.source === expectedEnd)
        cePos = ce.offset + ce.source.length;
      else {
        const name = fcName[0].toUpperCase() + fcName.substring(1);
        const msg = atRoot ? `${name} must end with a ${expectedEnd}` : `${name} in block collection must be sufficiently indented and end with a ${expectedEnd}`;
        onError(offset, atRoot ? "MISSING_CHAR" : "BAD_INDENT", msg);
        if (ce && ce.source.length !== 1)
          ee.unshift(ce);
      }
      if (ee.length > 0) {
        const end = resolveEnd.resolveEnd(ee, cePos, ctx.options.strict, onError);
        if (end.comment) {
          if (coll.comment)
            coll.comment += "\n" + end.comment;
          else
            coll.comment = end.comment;
        }
        coll.range = [fc.offset, cePos, end.offset];
      } else {
        coll.range = [fc.offset, cePos, cePos];
      }
      return coll;
    }
    exports.resolveFlowCollection = resolveFlowCollection;
  }
});

// node_modules/yaml/dist/compose/compose-collection.js
var require_compose_collection = __commonJS({
  "node_modules/yaml/dist/compose/compose-collection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var resolveBlockMap = require_resolve_block_map();
    var resolveBlockSeq = require_resolve_block_seq();
    var resolveFlowCollection = require_resolve_flow_collection();
    function resolveCollection(CN, ctx, token, onError, tagName, tag) {
      const coll = token.type === "block-map" ? resolveBlockMap.resolveBlockMap(CN, ctx, token, onError, tag) : token.type === "block-seq" ? resolveBlockSeq.resolveBlockSeq(CN, ctx, token, onError, tag) : resolveFlowCollection.resolveFlowCollection(CN, ctx, token, onError, tag);
      const Coll = coll.constructor;
      if (tagName === "!" || tagName === Coll.tagName) {
        coll.tag = Coll.tagName;
        return coll;
      }
      if (tagName)
        coll.tag = tagName;
      return coll;
    }
    function composeCollection(CN, ctx, token, props, onError) {
      const tagToken = props.tag;
      const tagName = !tagToken ? null : ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg));
      if (token.type === "block-seq") {
        const { anchor, newlineAfterProp: nl } = props;
        const lastProp = anchor && tagToken ? anchor.offset > tagToken.offset ? anchor : tagToken : anchor ?? tagToken;
        if (lastProp && (!nl || nl.offset < lastProp.offset)) {
          const message = "Missing newline after block sequence props";
          onError(lastProp, "MISSING_CHAR", message);
        }
      }
      const expType = token.type === "block-map" ? "map" : token.type === "block-seq" ? "seq" : token.start.source === "{" ? "map" : "seq";
      if (!tagToken || !tagName || tagName === "!" || tagName === YAMLMap.YAMLMap.tagName && expType === "map" || tagName === YAMLSeq.YAMLSeq.tagName && expType === "seq") {
        return resolveCollection(CN, ctx, token, onError, tagName);
      }
      let tag = ctx.schema.tags.find((t) => t.tag === tagName && t.collection === expType);
      if (!tag) {
        const kt = ctx.schema.knownTags[tagName];
        if (kt?.collection === expType) {
          ctx.schema.tags.push(Object.assign({}, kt, { default: false }));
          tag = kt;
        } else {
          if (kt) {
            onError(tagToken, "BAD_COLLECTION_TYPE", `${kt.tag} used for ${expType} collection, but expects ${kt.collection ?? "scalar"}`, true);
          } else {
            onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, true);
          }
          return resolveCollection(CN, ctx, token, onError, tagName);
        }
      }
      const coll = resolveCollection(CN, ctx, token, onError, tagName, tag);
      const res = tag.resolve?.(coll, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg), ctx.options) ?? coll;
      const node = identity.isNode(res) ? res : new Scalar.Scalar(res);
      node.range = coll.range;
      node.tag = tagName;
      if (tag?.format)
        node.format = tag.format;
      return node;
    }
    exports.composeCollection = composeCollection;
  }
});

// node_modules/yaml/dist/compose/resolve-block-scalar.js
var require_resolve_block_scalar = __commonJS({
  "node_modules/yaml/dist/compose/resolve-block-scalar.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    function resolveBlockScalar(ctx, scalar, onError) {
      const start = scalar.offset;
      const header = parseBlockScalarHeader(scalar, ctx.options.strict, onError);
      if (!header)
        return { value: "", type: null, comment: "", range: [start, start, start] };
      const type = header.mode === ">" ? Scalar.Scalar.BLOCK_FOLDED : Scalar.Scalar.BLOCK_LITERAL;
      const lines = scalar.source ? splitLines(scalar.source) : [];
      let chompStart = lines.length;
      for (let i = lines.length - 1; i >= 0; --i) {
        const content = lines[i][1];
        if (content === "" || content === "\r")
          chompStart = i;
        else
          break;
      }
      if (chompStart === 0) {
        const value2 = header.chomp === "+" && lines.length > 0 ? "\n".repeat(Math.max(1, lines.length - 1)) : "";
        let end2 = start + header.length;
        if (scalar.source)
          end2 += scalar.source.length;
        return { value: value2, type, comment: header.comment, range: [start, end2, end2] };
      }
      let trimIndent = scalar.indent + header.indent;
      let offset = scalar.offset + header.length;
      let contentStart = 0;
      for (let i = 0; i < chompStart; ++i) {
        const [indent, content] = lines[i];
        if (content === "" || content === "\r") {
          if (header.indent === 0 && indent.length > trimIndent)
            trimIndent = indent.length;
        } else {
          if (indent.length < trimIndent) {
            const message = "Block scalars with more-indented leading empty lines must use an explicit indentation indicator";
            onError(offset + indent.length, "MISSING_CHAR", message);
          }
          if (header.indent === 0)
            trimIndent = indent.length;
          contentStart = i;
          if (trimIndent === 0 && !ctx.atRoot) {
            const message = "Block scalar values in collections must be indented";
            onError(offset, "BAD_INDENT", message);
          }
          break;
        }
        offset += indent.length + content.length + 1;
      }
      for (let i = lines.length - 1; i >= chompStart; --i) {
        if (lines[i][0].length > trimIndent)
          chompStart = i + 1;
      }
      let value = "";
      let sep = "";
      let prevMoreIndented = false;
      for (let i = 0; i < contentStart; ++i)
        value += lines[i][0].slice(trimIndent) + "\n";
      for (let i = contentStart; i < chompStart; ++i) {
        let [indent, content] = lines[i];
        offset += indent.length + content.length + 1;
        const crlf = content[content.length - 1] === "\r";
        if (crlf)
          content = content.slice(0, -1);
        if (content && indent.length < trimIndent) {
          const src = header.indent ? "explicit indentation indicator" : "first line";
          const message = `Block scalar lines must not be less indented than their ${src}`;
          onError(offset - content.length - (crlf ? 2 : 1), "BAD_INDENT", message);
          indent = "";
        }
        if (type === Scalar.Scalar.BLOCK_LITERAL) {
          value += sep + indent.slice(trimIndent) + content;
          sep = "\n";
        } else if (indent.length > trimIndent || content[0] === "	") {
          if (sep === " ")
            sep = "\n";
          else if (!prevMoreIndented && sep === "\n")
            sep = "\n\n";
          value += sep + indent.slice(trimIndent) + content;
          sep = "\n";
          prevMoreIndented = true;
        } else if (content === "") {
          if (sep === "\n")
            value += "\n";
          else
            sep = "\n";
        } else {
          value += sep + content;
          sep = " ";
          prevMoreIndented = false;
        }
      }
      switch (header.chomp) {
        case "-":
          break;
        case "+":
          for (let i = chompStart; i < lines.length; ++i)
            value += "\n" + lines[i][0].slice(trimIndent);
          if (value[value.length - 1] !== "\n")
            value += "\n";
          break;
        default:
          value += "\n";
      }
      const end = start + header.length + scalar.source.length;
      return { value, type, comment: header.comment, range: [start, end, end] };
    }
    function parseBlockScalarHeader({ offset, props }, strict, onError) {
      if (props[0].type !== "block-scalar-header") {
        onError(props[0], "IMPOSSIBLE", "Block scalar header not found");
        return null;
      }
      const { source } = props[0];
      const mode = source[0];
      let indent = 0;
      let chomp = "";
      let error = -1;
      for (let i = 1; i < source.length; ++i) {
        const ch = source[i];
        if (!chomp && (ch === "-" || ch === "+"))
          chomp = ch;
        else {
          const n = Number(ch);
          if (!indent && n)
            indent = n;
          else if (error === -1)
            error = offset + i;
        }
      }
      if (error !== -1)
        onError(error, "UNEXPECTED_TOKEN", `Block scalar header includes extra characters: ${source}`);
      let hasSpace = false;
      let comment = "";
      let length = source.length;
      for (let i = 1; i < props.length; ++i) {
        const token = props[i];
        switch (token.type) {
          case "space":
            hasSpace = true;
          // fallthrough
          case "newline":
            length += token.source.length;
            break;
          case "comment":
            if (strict && !hasSpace) {
              const message = "Comments must be separated from other tokens by white space characters";
              onError(token, "MISSING_CHAR", message);
            }
            length += token.source.length;
            comment = token.source.substring(1);
            break;
          case "error":
            onError(token, "UNEXPECTED_TOKEN", token.message);
            length += token.source.length;
            break;
          /* istanbul ignore next should not happen */
          default: {
            const message = `Unexpected token in block scalar header: ${token.type}`;
            onError(token, "UNEXPECTED_TOKEN", message);
            const ts = token.source;
            if (ts && typeof ts === "string")
              length += ts.length;
          }
        }
      }
      return { mode, indent, chomp, comment, length };
    }
    function splitLines(source) {
      const split = source.split(/\n( *)/);
      const first = split[0];
      const m = first.match(/^( *)/);
      const line0 = m?.[1] ? [m[1], first.slice(m[1].length)] : ["", first];
      const lines = [line0];
      for (let i = 1; i < split.length; i += 2)
        lines.push([split[i], split[i + 1]]);
      return lines;
    }
    exports.resolveBlockScalar = resolveBlockScalar;
  }
});

// node_modules/yaml/dist/compose/resolve-flow-scalar.js
var require_resolve_flow_scalar = __commonJS({
  "node_modules/yaml/dist/compose/resolve-flow-scalar.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var resolveEnd = require_resolve_end();
    function resolveFlowScalar(scalar, strict, onError) {
      const { offset, type, source, end } = scalar;
      let _type;
      let value;
      const _onError = (rel, code, msg) => onError(offset + rel, code, msg);
      switch (type) {
        case "scalar":
          _type = Scalar.Scalar.PLAIN;
          value = plainValue(source, _onError);
          break;
        case "single-quoted-scalar":
          _type = Scalar.Scalar.QUOTE_SINGLE;
          value = singleQuotedValue(source, _onError);
          break;
        case "double-quoted-scalar":
          _type = Scalar.Scalar.QUOTE_DOUBLE;
          value = doubleQuotedValue(source, _onError);
          break;
        /* istanbul ignore next should not happen */
        default:
          onError(scalar, "UNEXPECTED_TOKEN", `Expected a flow scalar value, but found: ${type}`);
          return {
            value: "",
            type: null,
            comment: "",
            range: [offset, offset + source.length, offset + source.length]
          };
      }
      const valueEnd = offset + source.length;
      const re = resolveEnd.resolveEnd(end, valueEnd, strict, onError);
      return {
        value,
        type: _type,
        comment: re.comment,
        range: [offset, valueEnd, re.offset]
      };
    }
    function plainValue(source, onError) {
      let badChar = "";
      switch (source[0]) {
        /* istanbul ignore next should not happen */
        case "	":
          badChar = "a tab character";
          break;
        case ",":
          badChar = "flow indicator character ,";
          break;
        case "%":
          badChar = "directive indicator character %";
          break;
        case "|":
        case ">": {
          badChar = `block scalar indicator ${source[0]}`;
          break;
        }
        case "@":
        case "`": {
          badChar = `reserved character ${source[0]}`;
          break;
        }
      }
      if (badChar)
        onError(0, "BAD_SCALAR_START", `Plain value cannot start with ${badChar}`);
      return unfoldLines(source);
    }
    function singleQuotedValue(source, onError) {
      if (source[source.length - 1] !== "'" || source.length === 1)
        onError(source.length, "MISSING_CHAR", "Missing closing 'quote");
      return unfoldLines(source.slice(1, -1)).replace(/''/g, "'");
    }
    function unfoldLines(source) {
      const line = /(.*?)\r?\n/sy;
      let match = line.exec(source);
      if (!match)
        return source;
      let trimEnd, trimBoth;
      try {
        trimEnd = new RegExp("(?<![ 	])[ 	]+$");
        trimBoth = new RegExp("^[ 	]+|(?<![ 	])[ 	]+$", "g");
      } catch {
        trimEnd = /[ \t]+$/;
        trimBoth = /^[ \t]+|[ \t]+$/g;
      }
      let res = match[1].replace(trimEnd, "");
      let sep = " ";
      let pos = line.lastIndex;
      while (match = line.exec(source)) {
        const lm = match[1].replace(trimBoth, "");
        if (lm === "") {
          if (sep === "\n")
            res += sep;
          else
            sep = "\n";
        } else {
          res += sep + lm;
          sep = " ";
        }
        pos = line.lastIndex;
      }
      const last = /[ \t]*(.*)/sy;
      last.lastIndex = pos;
      match = last.exec(source);
      return res + sep + (match?.[1] ?? "");
    }
    function doubleQuotedValue(source, onError) {
      let res = "";
      for (let i = 1; i < source.length - 1; ++i) {
        const ch = source[i];
        if (ch === "\r" && source[i + 1] === "\n")
          continue;
        if (ch === "\n") {
          const { fold, offset } = foldNewline(source, i);
          res += fold;
          i = offset;
        } else if (ch === "\\") {
          let next = source[++i];
          const cc = escapeCodes[next];
          if (cc)
            res += cc;
          else if (next === "\n") {
            next = source[i + 1];
            while (next === " " || next === "	")
              next = source[++i + 1];
          } else if (next === "\r" && source[i + 1] === "\n") {
            next = source[++i + 1];
            while (next === " " || next === "	")
              next = source[++i + 1];
          } else if (next === "x" || next === "u" || next === "U") {
            const length = next === "x" ? 2 : next === "u" ? 4 : 8;
            res += parseCharCode(source, i + 1, length, onError);
            i += length;
          } else {
            const raw = source.substr(i - 1, 2);
            onError(i - 1, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
            res += raw;
          }
        } else if (ch === " " || ch === "	") {
          const wsStart = i;
          let next = source[i + 1];
          while (next === " " || next === "	")
            next = source[++i + 1];
          if (next !== "\n" && !(next === "\r" && source[i + 2] === "\n"))
            res += i > wsStart ? source.slice(wsStart, i + 1) : ch;
        } else {
          res += ch;
        }
      }
      if (source[source.length - 1] !== '"' || source.length === 1)
        onError(source.length, "MISSING_CHAR", 'Missing closing "quote');
      return res;
    }
    function foldNewline(source, offset) {
      let fold = "";
      let ch = source[offset + 1];
      while (ch === " " || ch === "	" || ch === "\n" || ch === "\r") {
        if (ch === "\r" && source[offset + 2] !== "\n")
          break;
        if (ch === "\n")
          fold += "\n";
        offset += 1;
        ch = source[offset + 1];
      }
      if (!fold)
        fold = " ";
      return { fold, offset };
    }
    var escapeCodes = {
      "0": "\0",
      // null character
      a: "\x07",
      // bell character
      b: "\b",
      // backspace
      e: "\x1B",
      // escape character
      f: "\f",
      // form feed
      n: "\n",
      // line feed
      r: "\r",
      // carriage return
      t: "	",
      // horizontal tab
      v: "\v",
      // vertical tab
      N: "\x85",
      // Unicode next line
      _: "\xA0",
      // Unicode non-breaking space
      L: "\u2028",
      // Unicode line separator
      P: "\u2029",
      // Unicode paragraph separator
      " ": " ",
      '"': '"',
      "/": "/",
      "\\": "\\",
      "	": "	"
    };
    function parseCharCode(source, offset, length, onError) {
      const cc = source.substr(offset, length);
      const ok = cc.length === length && /^[0-9a-fA-F]+$/.test(cc);
      const code = ok ? parseInt(cc, 16) : NaN;
      try {
        return String.fromCodePoint(code);
      } catch {
        const raw = source.substr(offset - 2, length + 2);
        onError(offset - 2, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
        return raw;
      }
    }
    exports.resolveFlowScalar = resolveFlowScalar;
  }
});

// node_modules/yaml/dist/compose/compose-scalar.js
var require_compose_scalar = __commonJS({
  "node_modules/yaml/dist/compose/compose-scalar.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var resolveBlockScalar = require_resolve_block_scalar();
    var resolveFlowScalar = require_resolve_flow_scalar();
    function composeScalar(ctx, token, tagToken, onError) {
      const { value, type, comment, range } = token.type === "block-scalar" ? resolveBlockScalar.resolveBlockScalar(ctx, token, onError) : resolveFlowScalar.resolveFlowScalar(token, ctx.options.strict, onError);
      const tagName = tagToken ? ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg)) : null;
      let tag;
      if (ctx.options.stringKeys && ctx.atKey) {
        tag = ctx.schema[identity.SCALAR];
      } else if (tagName)
        tag = findScalarTagByName(ctx.schema, value, tagName, tagToken, onError);
      else if (token.type === "scalar")
        tag = findScalarTagByTest(ctx, value, token, onError);
      else
        tag = ctx.schema[identity.SCALAR];
      let scalar;
      try {
        const res = tag.resolve(value, (msg) => onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg), ctx.options);
        scalar = identity.isScalar(res) ? res : new Scalar.Scalar(res);
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg);
        scalar = new Scalar.Scalar(value);
      }
      scalar.range = range;
      scalar.source = value;
      if (type)
        scalar.type = type;
      if (tagName)
        scalar.tag = tagName;
      if (tag.format)
        scalar.format = tag.format;
      if (comment)
        scalar.comment = comment;
      return scalar;
    }
    function findScalarTagByName(schema, value, tagName, tagToken, onError) {
      if (tagName === "!")
        return schema[identity.SCALAR];
      const matchWithTest = [];
      for (const tag of schema.tags) {
        if (!tag.collection && tag.tag === tagName) {
          if (tag.default && tag.test)
            matchWithTest.push(tag);
          else
            return tag;
        }
      }
      for (const tag of matchWithTest)
        if (tag.test?.test(value))
          return tag;
      const kt = schema.knownTags[tagName];
      if (kt && !kt.collection) {
        schema.tags.push(Object.assign({}, kt, { default: false, test: void 0 }));
        return kt;
      }
      onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, tagName !== "tag:yaml.org,2002:str");
      return schema[identity.SCALAR];
    }
    function findScalarTagByTest({ atKey, directives, schema }, value, token, onError) {
      const tag = schema.tags.find((tag2) => (tag2.default === true || atKey && tag2.default === "key") && tag2.test?.test(value)) || schema[identity.SCALAR];
      if (schema.compat) {
        const compat = schema.compat.find((tag2) => tag2.default && tag2.test?.test(value)) ?? schema[identity.SCALAR];
        if (tag.tag !== compat.tag) {
          const ts = directives.tagString(tag.tag);
          const cs = directives.tagString(compat.tag);
          const msg = `Value may be parsed as either ${ts} or ${cs}`;
          onError(token, "TAG_RESOLVE_FAILED", msg, true);
        }
      }
      return tag;
    }
    exports.composeScalar = composeScalar;
  }
});

// node_modules/yaml/dist/compose/util-empty-scalar-position.js
var require_util_empty_scalar_position = __commonJS({
  "node_modules/yaml/dist/compose/util-empty-scalar-position.js"(exports) {
    "use strict";
    function emptyScalarPosition(offset, before, pos) {
      if (before) {
        pos ?? (pos = before.length);
        for (let i = pos - 1; i >= 0; --i) {
          let st = before[i];
          switch (st.type) {
            case "space":
            case "comment":
            case "newline":
              offset -= st.source.length;
              continue;
          }
          st = before[++i];
          while (st?.type === "space") {
            offset += st.source.length;
            st = before[++i];
          }
          break;
        }
      }
      return offset;
    }
    exports.emptyScalarPosition = emptyScalarPosition;
  }
});

// node_modules/yaml/dist/compose/compose-node.js
var require_compose_node = __commonJS({
  "node_modules/yaml/dist/compose/compose-node.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var identity = require_identity();
    var composeCollection = require_compose_collection();
    var composeScalar = require_compose_scalar();
    var resolveEnd = require_resolve_end();
    var utilEmptyScalarPosition = require_util_empty_scalar_position();
    var CN = { composeNode, composeEmptyNode };
    function composeNode(ctx, token, props, onError) {
      const atKey = ctx.atKey;
      const { spaceBefore, comment, anchor, tag } = props;
      let node;
      let isSrcToken = true;
      switch (token.type) {
        case "alias":
          node = composeAlias(ctx, token, onError);
          if (anchor || tag)
            onError(token, "ALIAS_PROPS", "An alias node must not specify any properties");
          break;
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
        case "block-scalar":
          node = composeScalar.composeScalar(ctx, token, tag, onError);
          if (anchor)
            node.anchor = anchor.source.substring(1);
          break;
        case "block-map":
        case "block-seq":
        case "flow-collection":
          try {
            node = composeCollection.composeCollection(CN, ctx, token, props, onError);
            if (anchor)
              node.anchor = anchor.source.substring(1);
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            onError(token, "RESOURCE_EXHAUSTION", message);
          }
          break;
        default: {
          const message = token.type === "error" ? token.message : `Unsupported token (type: ${token.type})`;
          onError(token, "UNEXPECTED_TOKEN", message);
          isSrcToken = false;
        }
      }
      node ?? (node = composeEmptyNode(ctx, token.offset, void 0, null, props, onError));
      if (anchor && node.anchor === "")
        onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
      if (atKey && ctx.options.stringKeys && (!identity.isScalar(node) || typeof node.value !== "string" || node.tag && node.tag !== "tag:yaml.org,2002:str")) {
        const msg = "With stringKeys, all keys must be strings";
        onError(tag ?? token, "NON_STRING_KEY", msg);
      }
      if (spaceBefore)
        node.spaceBefore = true;
      if (comment) {
        if (token.type === "scalar" && token.source === "")
          node.comment = comment;
        else
          node.commentBefore = comment;
      }
      if (ctx.options.keepSourceTokens && isSrcToken)
        node.srcToken = token;
      return node;
    }
    function composeEmptyNode(ctx, offset, before, pos, { spaceBefore, comment, anchor, tag, end }, onError) {
      const token = {
        type: "scalar",
        offset: utilEmptyScalarPosition.emptyScalarPosition(offset, before, pos),
        indent: -1,
        source: ""
      };
      const node = composeScalar.composeScalar(ctx, token, tag, onError);
      if (anchor) {
        node.anchor = anchor.source.substring(1);
        if (node.anchor === "")
          onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
      }
      if (spaceBefore)
        node.spaceBefore = true;
      if (comment) {
        node.comment = comment;
        node.range[2] = end;
      }
      return node;
    }
    function composeAlias({ options }, { offset, source, end }, onError) {
      const alias = new Alias.Alias(source.substring(1));
      if (alias.source === "")
        onError(offset, "BAD_ALIAS", "Alias cannot be an empty string");
      if (alias.source.endsWith(":"))
        onError(offset + source.length - 1, "BAD_ALIAS", "Alias ending in : is ambiguous", true);
      const valueEnd = offset + source.length;
      const re = resolveEnd.resolveEnd(end, valueEnd, options.strict, onError);
      alias.range = [offset, valueEnd, re.offset];
      if (re.comment)
        alias.comment = re.comment;
      return alias;
    }
    exports.composeEmptyNode = composeEmptyNode;
    exports.composeNode = composeNode;
  }
});

// node_modules/yaml/dist/compose/compose-doc.js
var require_compose_doc = __commonJS({
  "node_modules/yaml/dist/compose/compose-doc.js"(exports) {
    "use strict";
    var Document2 = require_Document();
    var composeNode = require_compose_node();
    var resolveEnd = require_resolve_end();
    var resolveProps = require_resolve_props();
    function composeDoc(options, directives, { offset, start, value, end }, onError) {
      const opts = Object.assign({ _directives: directives }, options);
      const doc = new Document2.Document(void 0, opts);
      const ctx = {
        atKey: false,
        atRoot: true,
        directives: doc.directives,
        options: doc.options,
        schema: doc.schema
      };
      const props = resolveProps.resolveProps(start, {
        indicator: "doc-start",
        next: value ?? end?.[0],
        offset,
        onError,
        parentIndent: 0,
        startOnNewline: true
      });
      if (props.found) {
        doc.directives.docStart = true;
        if (value && (value.type === "block-map" || value.type === "block-seq") && !props.hasNewline)
          onError(props.end, "MISSING_CHAR", "Block collection cannot start on same line with directives-end marker");
      }
      doc.contents = value ? composeNode.composeNode(ctx, value, props, onError) : composeNode.composeEmptyNode(ctx, props.end, start, null, props, onError);
      const contentEnd = doc.contents.range[2];
      const re = resolveEnd.resolveEnd(end, contentEnd, false, onError);
      if (re.comment)
        doc.comment = re.comment;
      doc.range = [offset, contentEnd, re.offset];
      return doc;
    }
    exports.composeDoc = composeDoc;
  }
});

// node_modules/yaml/dist/compose/composer.js
var require_composer = __commonJS({
  "node_modules/yaml/dist/compose/composer.js"(exports) {
    "use strict";
    var node_process = __require("process");
    var directives = require_directives();
    var Document2 = require_Document();
    var errors = require_errors();
    var identity = require_identity();
    var composeDoc = require_compose_doc();
    var resolveEnd = require_resolve_end();
    function getErrorPos(src) {
      if (typeof src === "number")
        return [src, src + 1];
      if (Array.isArray(src))
        return src.length === 2 ? src : [src[0], src[1]];
      const { offset, source } = src;
      return [offset, offset + (typeof source === "string" ? source.length : 1)];
    }
    function parsePrelude(prelude) {
      let comment = "";
      let atComment = false;
      let afterEmptyLine = false;
      for (let i = 0; i < prelude.length; ++i) {
        const source = prelude[i];
        switch (source[0]) {
          case "#":
            comment += (comment === "" ? "" : afterEmptyLine ? "\n\n" : "\n") + (source.substring(1) || " ");
            atComment = true;
            afterEmptyLine = false;
            break;
          case "%":
            if (prelude[i + 1]?.[0] !== "#")
              i += 1;
            atComment = false;
            break;
          default:
            if (!atComment)
              afterEmptyLine = true;
            atComment = false;
        }
      }
      return { comment, afterEmptyLine };
    }
    var Composer = class {
      constructor(options = {}) {
        this.doc = null;
        this.atDirectives = false;
        this.prelude = [];
        this.errors = [];
        this.warnings = [];
        this.onError = (source, code, message, warning) => {
          const pos = getErrorPos(source);
          if (warning)
            this.warnings.push(new errors.YAMLWarning(pos, code, message));
          else
            this.errors.push(new errors.YAMLParseError(pos, code, message));
        };
        this.directives = new directives.Directives({ version: options.version || "1.2" });
        this.options = options;
      }
      decorate(doc, afterDoc) {
        const { comment, afterEmptyLine } = parsePrelude(this.prelude);
        if (comment) {
          const dc = doc.contents;
          if (afterDoc) {
            doc.comment = doc.comment ? `${doc.comment}
${comment}` : comment;
          } else if (afterEmptyLine || doc.directives.docStart || !dc) {
            doc.commentBefore = comment;
          } else if (identity.isCollection(dc) && !dc.flow && dc.items.length > 0) {
            let it = dc.items[0];
            if (identity.isPair(it))
              it = it.key;
            const cb = it.commentBefore;
            it.commentBefore = cb ? `${comment}
${cb}` : comment;
          } else {
            const cb = dc.commentBefore;
            dc.commentBefore = cb ? `${comment}
${cb}` : comment;
          }
        }
        if (afterDoc) {
          for (let i = 0; i < this.errors.length; ++i)
            doc.errors.push(this.errors[i]);
          for (let i = 0; i < this.warnings.length; ++i)
            doc.warnings.push(this.warnings[i]);
        } else {
          doc.errors = this.errors;
          doc.warnings = this.warnings;
        }
        this.prelude = [];
        this.errors = [];
        this.warnings = [];
      }
      /**
       * Current stream status information.
       *
       * Mostly useful at the end of input for an empty stream.
       */
      streamInfo() {
        return {
          comment: parsePrelude(this.prelude).comment,
          directives: this.directives,
          errors: this.errors,
          warnings: this.warnings
        };
      }
      /**
       * Compose tokens into documents.
       *
       * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
       * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
       */
      *compose(tokens, forceDoc = false, endOffset = -1) {
        for (const token of tokens)
          yield* this.next(token);
        yield* this.end(forceDoc, endOffset);
      }
      /** Advance the composer by one CST token. */
      *next(token) {
        if (node_process.env.LOG_STREAM)
          console.dir(token, { depth: null });
        switch (token.type) {
          case "directive":
            this.directives.add(token.source, (offset, message, warning) => {
              const pos = getErrorPos(token);
              pos[0] += offset;
              this.onError(pos, "BAD_DIRECTIVE", message, warning);
            });
            this.prelude.push(token.source);
            this.atDirectives = true;
            break;
          case "document": {
            const doc = composeDoc.composeDoc(this.options, this.directives, token, this.onError);
            if (this.atDirectives && !doc.directives.docStart)
              this.onError(token, "MISSING_CHAR", "Missing directives-end/doc-start indicator line");
            this.decorate(doc, false);
            if (this.doc)
              yield this.doc;
            this.doc = doc;
            this.atDirectives = false;
            break;
          }
          case "byte-order-mark":
          case "space":
            break;
          case "comment":
          case "newline":
            this.prelude.push(token.source);
            break;
          case "error": {
            const msg = token.source ? `${token.message}: ${JSON.stringify(token.source)}` : token.message;
            const error = new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg);
            if (this.atDirectives || !this.doc)
              this.errors.push(error);
            else
              this.doc.errors.push(error);
            break;
          }
          case "doc-end": {
            if (!this.doc) {
              const msg = "Unexpected doc-end without preceding document";
              this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg));
              break;
            }
            this.doc.directives.docEnd = true;
            const end = resolveEnd.resolveEnd(token.end, token.offset + token.source.length, this.doc.options.strict, this.onError);
            this.decorate(this.doc, true);
            if (end.comment) {
              const dc = this.doc.comment;
              this.doc.comment = dc ? `${dc}
${end.comment}` : end.comment;
            }
            this.doc.range[2] = end.offset;
            break;
          }
          default:
            this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", `Unsupported token ${token.type}`));
        }
      }
      /**
       * Call at end of input to yield any remaining document.
       *
       * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
       * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
       */
      *end(forceDoc = false, endOffset = -1) {
        if (this.doc) {
          this.decorate(this.doc, true);
          yield this.doc;
          this.doc = null;
        } else if (forceDoc) {
          const opts = Object.assign({ _directives: this.directives }, this.options);
          const doc = new Document2.Document(void 0, opts);
          if (this.atDirectives)
            this.onError(endOffset, "MISSING_CHAR", "Missing directives-end indicator line");
          doc.range = [0, endOffset, endOffset];
          this.decorate(doc, false);
          yield doc;
        }
      }
    };
    exports.Composer = Composer;
  }
});

// node_modules/yaml/dist/parse/cst-scalar.js
var require_cst_scalar = __commonJS({
  "node_modules/yaml/dist/parse/cst-scalar.js"(exports) {
    "use strict";
    var resolveBlockScalar = require_resolve_block_scalar();
    var resolveFlowScalar = require_resolve_flow_scalar();
    var errors = require_errors();
    var stringifyString = require_stringifyString();
    function resolveAsScalar(token, strict = true, onError) {
      if (token) {
        const _onError = (pos, code, message) => {
          const offset = typeof pos === "number" ? pos : Array.isArray(pos) ? pos[0] : pos.offset;
          if (onError)
            onError(offset, code, message);
          else
            throw new errors.YAMLParseError([offset, offset + 1], code, message);
        };
        switch (token.type) {
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return resolveFlowScalar.resolveFlowScalar(token, strict, _onError);
          case "block-scalar":
            return resolveBlockScalar.resolveBlockScalar({ options: { strict } }, token, _onError);
        }
      }
      return null;
    }
    function createScalarToken(value, context) {
      const { implicitKey = false, indent, inFlow = false, offset = -1, type = "PLAIN" } = context;
      const source = stringifyString.stringifyString({ type, value }, {
        implicitKey,
        indent: indent > 0 ? " ".repeat(indent) : "",
        inFlow,
        options: { blockQuote: true, lineWidth: -1 }
      });
      const end = context.end ?? [
        { type: "newline", offset: -1, indent, source: "\n" }
      ];
      switch (source[0]) {
        case "|":
        case ">": {
          const he = source.indexOf("\n");
          const head = source.substring(0, he);
          const body = source.substring(he + 1) + "\n";
          const props = [
            { type: "block-scalar-header", offset, indent, source: head }
          ];
          if (!addEndtoBlockProps(props, end))
            props.push({ type: "newline", offset: -1, indent, source: "\n" });
          return { type: "block-scalar", offset, indent, props, source: body };
        }
        case '"':
          return { type: "double-quoted-scalar", offset, indent, source, end };
        case "'":
          return { type: "single-quoted-scalar", offset, indent, source, end };
        default:
          return { type: "scalar", offset, indent, source, end };
      }
    }
    function setScalarValue(token, value, context = {}) {
      let { afterKey = false, implicitKey = false, inFlow = false, type } = context;
      let indent = "indent" in token ? token.indent : null;
      if (afterKey && typeof indent === "number")
        indent += 2;
      if (!type)
        switch (token.type) {
          case "single-quoted-scalar":
            type = "QUOTE_SINGLE";
            break;
          case "double-quoted-scalar":
            type = "QUOTE_DOUBLE";
            break;
          case "block-scalar": {
            const header = token.props[0];
            if (header.type !== "block-scalar-header")
              throw new Error("Invalid block scalar header");
            type = header.source[0] === ">" ? "BLOCK_FOLDED" : "BLOCK_LITERAL";
            break;
          }
          default:
            type = "PLAIN";
        }
      const source = stringifyString.stringifyString({ type, value }, {
        implicitKey: implicitKey || indent === null,
        indent: indent !== null && indent > 0 ? " ".repeat(indent) : "",
        inFlow,
        options: { blockQuote: true, lineWidth: -1 }
      });
      switch (source[0]) {
        case "|":
        case ">":
          setBlockScalarValue(token, source);
          break;
        case '"':
          setFlowScalarValue(token, source, "double-quoted-scalar");
          break;
        case "'":
          setFlowScalarValue(token, source, "single-quoted-scalar");
          break;
        default:
          setFlowScalarValue(token, source, "scalar");
      }
    }
    function setBlockScalarValue(token, source) {
      const he = source.indexOf("\n");
      const head = source.substring(0, he);
      const body = source.substring(he + 1) + "\n";
      if (token.type === "block-scalar") {
        const header = token.props[0];
        if (header.type !== "block-scalar-header")
          throw new Error("Invalid block scalar header");
        header.source = head;
        token.source = body;
      } else {
        const { offset } = token;
        const indent = "indent" in token ? token.indent : -1;
        const props = [
          { type: "block-scalar-header", offset, indent, source: head }
        ];
        if (!addEndtoBlockProps(props, "end" in token ? token.end : void 0))
          props.push({ type: "newline", offset: -1, indent, source: "\n" });
        for (const key of Object.keys(token))
          if (key !== "type" && key !== "offset")
            delete token[key];
        Object.assign(token, { type: "block-scalar", indent, props, source: body });
      }
    }
    function addEndtoBlockProps(props, end) {
      if (end)
        for (const st of end)
          switch (st.type) {
            case "space":
            case "comment":
              props.push(st);
              break;
            case "newline":
              props.push(st);
              return true;
          }
      return false;
    }
    function setFlowScalarValue(token, source, type) {
      switch (token.type) {
        case "scalar":
        case "double-quoted-scalar":
        case "single-quoted-scalar":
          token.type = type;
          token.source = source;
          break;
        case "block-scalar": {
          const end = token.props.slice(1);
          let oa = source.length;
          if (token.props[0].type === "block-scalar-header")
            oa -= token.props[0].source.length;
          for (const tok of end)
            tok.offset += oa;
          delete token.props;
          Object.assign(token, { type, source, end });
          break;
        }
        case "block-map":
        case "block-seq": {
          const offset = token.offset + source.length;
          const nl = { type: "newline", offset, indent: token.indent, source: "\n" };
          delete token.items;
          Object.assign(token, { type, source, end: [nl] });
          break;
        }
        default: {
          const indent = "indent" in token ? token.indent : -1;
          const end = "end" in token && Array.isArray(token.end) ? token.end.filter((st) => st.type === "space" || st.type === "comment" || st.type === "newline") : [];
          for (const key of Object.keys(token))
            if (key !== "type" && key !== "offset")
              delete token[key];
          Object.assign(token, { type, indent, source, end });
        }
      }
    }
    exports.createScalarToken = createScalarToken;
    exports.resolveAsScalar = resolveAsScalar;
    exports.setScalarValue = setScalarValue;
  }
});

// node_modules/yaml/dist/parse/cst-stringify.js
var require_cst_stringify = __commonJS({
  "node_modules/yaml/dist/parse/cst-stringify.js"(exports) {
    "use strict";
    var stringify = (cst) => "type" in cst ? stringifyToken(cst) : stringifyItem(cst);
    function stringifyToken(token) {
      switch (token.type) {
        case "block-scalar": {
          let res = "";
          for (const tok of token.props)
            res += stringifyToken(tok);
          return res + token.source;
        }
        case "block-map":
        case "block-seq": {
          let res = "";
          for (const item of token.items)
            res += stringifyItem(item);
          return res;
        }
        case "flow-collection": {
          let res = token.start.source;
          for (const item of token.items)
            res += stringifyItem(item);
          for (const st of token.end)
            res += st.source;
          return res;
        }
        case "document": {
          let res = stringifyItem(token);
          if (token.end)
            for (const st of token.end)
              res += st.source;
          return res;
        }
        default: {
          let res = token.source;
          if ("end" in token && token.end)
            for (const st of token.end)
              res += st.source;
          return res;
        }
      }
    }
    function stringifyItem({ start, key, sep, value }) {
      let res = "";
      for (const st of start)
        res += st.source;
      if (key)
        res += stringifyToken(key);
      if (sep)
        for (const st of sep)
          res += st.source;
      if (value)
        res += stringifyToken(value);
      return res;
    }
    exports.stringify = stringify;
  }
});

// node_modules/yaml/dist/parse/cst-visit.js
var require_cst_visit = __commonJS({
  "node_modules/yaml/dist/parse/cst-visit.js"(exports) {
    "use strict";
    var BREAK = Symbol("break visit");
    var SKIP = Symbol("skip children");
    var REMOVE = Symbol("remove item");
    function visit(cst, visitor) {
      if ("type" in cst && cst.type === "document")
        cst = { start: cst.start, value: cst.value };
      _visit(Object.freeze([]), cst, visitor);
    }
    visit.BREAK = BREAK;
    visit.SKIP = SKIP;
    visit.REMOVE = REMOVE;
    visit.itemAtPath = (cst, path) => {
      let item = cst;
      for (const [field, index] of path) {
        const tok = item?.[field];
        if (tok && "items" in tok) {
          item = tok.items[index];
        } else
          return void 0;
      }
      return item;
    };
    visit.parentCollection = (cst, path) => {
      const parent = visit.itemAtPath(cst, path.slice(0, -1));
      const field = path[path.length - 1][0];
      const coll = parent?.[field];
      if (coll && "items" in coll)
        return coll;
      throw new Error("Parent collection not found");
    };
    function _visit(path, item, visitor) {
      let ctrl = visitor(item, path);
      if (typeof ctrl === "symbol")
        return ctrl;
      for (const field of ["key", "value"]) {
        const token = item[field];
        if (token && "items" in token) {
          for (let i = 0; i < token.items.length; ++i) {
            const ci = _visit(Object.freeze(path.concat([[field, i]])), token.items[i], visitor);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              token.items.splice(i, 1);
              i -= 1;
            }
          }
          if (typeof ctrl === "function" && field === "key")
            ctrl = ctrl(item, path);
        }
      }
      return typeof ctrl === "function" ? ctrl(item, path) : ctrl;
    }
    exports.visit = visit;
  }
});

// node_modules/yaml/dist/parse/cst.js
var require_cst = __commonJS({
  "node_modules/yaml/dist/parse/cst.js"(exports) {
    "use strict";
    var cstScalar = require_cst_scalar();
    var cstStringify = require_cst_stringify();
    var cstVisit = require_cst_visit();
    var BOM = "\uFEFF";
    var DOCUMENT = "";
    var FLOW_END = "";
    var SCALAR = "";
    var isCollection = (token) => !!token && "items" in token;
    var isScalar4 = (token) => !!token && (token.type === "scalar" || token.type === "single-quoted-scalar" || token.type === "double-quoted-scalar" || token.type === "block-scalar");
    function prettyToken(token) {
      switch (token) {
        case BOM:
          return "<BOM>";
        case DOCUMENT:
          return "<DOC>";
        case FLOW_END:
          return "<FLOW_END>";
        case SCALAR:
          return "<SCALAR>";
        default:
          return JSON.stringify(token);
      }
    }
    function tokenType(source) {
      switch (source) {
        case BOM:
          return "byte-order-mark";
        case DOCUMENT:
          return "doc-mode";
        case FLOW_END:
          return "flow-error-end";
        case SCALAR:
          return "scalar";
        case "---":
          return "doc-start";
        case "...":
          return "doc-end";
        case "":
        case "\n":
        case "\r\n":
          return "newline";
        case "-":
          return "seq-item-ind";
        case "?":
          return "explicit-key-ind";
        case ":":
          return "map-value-ind";
        case "{":
          return "flow-map-start";
        case "}":
          return "flow-map-end";
        case "[":
          return "flow-seq-start";
        case "]":
          return "flow-seq-end";
        case ",":
          return "comma";
      }
      switch (source[0]) {
        case " ":
        case "	":
          return "space";
        case "#":
          return "comment";
        case "%":
          return "directive-line";
        case "*":
          return "alias";
        case "&":
          return "anchor";
        case "!":
          return "tag";
        case "'":
          return "single-quoted-scalar";
        case '"':
          return "double-quoted-scalar";
        case "|":
        case ">":
          return "block-scalar-header";
      }
      return null;
    }
    exports.createScalarToken = cstScalar.createScalarToken;
    exports.resolveAsScalar = cstScalar.resolveAsScalar;
    exports.setScalarValue = cstScalar.setScalarValue;
    exports.stringify = cstStringify.stringify;
    exports.visit = cstVisit.visit;
    exports.BOM = BOM;
    exports.DOCUMENT = DOCUMENT;
    exports.FLOW_END = FLOW_END;
    exports.SCALAR = SCALAR;
    exports.isCollection = isCollection;
    exports.isScalar = isScalar4;
    exports.prettyToken = prettyToken;
    exports.tokenType = tokenType;
  }
});

// node_modules/yaml/dist/parse/lexer.js
var require_lexer = __commonJS({
  "node_modules/yaml/dist/parse/lexer.js"(exports) {
    "use strict";
    var cst = require_cst();
    function isEmpty(ch) {
      switch (ch) {
        case void 0:
        case " ":
        case "\n":
        case "\r":
        case "	":
          return true;
        default:
          return false;
      }
    }
    var hexDigits = new Set("0123456789ABCDEFabcdef");
    var tagChars = new Set("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-#;/?:@&=+$_.!~*'()");
    var flowIndicatorChars = new Set(",[]{}");
    var invalidAnchorChars = new Set(" ,[]{}\n\r	");
    var isNotAnchorChar = (ch) => !ch || invalidAnchorChars.has(ch);
    var Lexer = class {
      constructor() {
        this.atEnd = false;
        this.blockScalarIndent = -1;
        this.blockScalarKeep = false;
        this.buffer = "";
        this.flowKey = false;
        this.flowLevel = 0;
        this.indentNext = 0;
        this.indentValue = 0;
        this.lineEndPos = null;
        this.next = null;
        this.pos = 0;
      }
      /**
       * Generate YAML tokens from the `source` string. If `incomplete`,
       * a part of the last line may be left as a buffer for the next call.
       *
       * @returns A generator of lexical tokens
       */
      *lex(source, incomplete = false) {
        if (source) {
          if (typeof source !== "string")
            throw TypeError("source is not a string");
          this.buffer = this.buffer ? this.buffer + source : source;
          this.lineEndPos = null;
        }
        this.atEnd = !incomplete;
        let next = this.next ?? "stream";
        while (next && (incomplete || this.hasChars(1)))
          next = yield* this.parseNext(next);
      }
      atLineEnd() {
        let i = this.pos;
        let ch = this.buffer[i];
        while (ch === " " || ch === "	")
          ch = this.buffer[++i];
        if (!ch || ch === "#" || ch === "\n")
          return true;
        if (ch === "\r")
          return this.buffer[i + 1] === "\n";
        return false;
      }
      charAt(n) {
        return this.buffer[this.pos + n];
      }
      continueScalar(offset) {
        let ch = this.buffer[offset];
        if (this.indentNext > 0) {
          let indent = 0;
          while (ch === " ")
            ch = this.buffer[++indent + offset];
          if (ch === "\r") {
            const next = this.buffer[indent + offset + 1];
            if (next === "\n" || !next && !this.atEnd)
              return offset + indent + 1;
          }
          return ch === "\n" || indent >= this.indentNext || !ch && !this.atEnd ? offset + indent : -1;
        }
        if (ch === "-" || ch === ".") {
          const dt = this.buffer.substr(offset, 3);
          if ((dt === "---" || dt === "...") && isEmpty(this.buffer[offset + 3]))
            return -1;
        }
        return offset;
      }
      getLine() {
        let end = this.lineEndPos;
        if (typeof end !== "number" || end !== -1 && end < this.pos) {
          end = this.buffer.indexOf("\n", this.pos);
          this.lineEndPos = end;
        }
        if (end === -1)
          return this.atEnd ? this.buffer.substring(this.pos) : null;
        if (this.buffer[end - 1] === "\r")
          end -= 1;
        return this.buffer.substring(this.pos, end);
      }
      hasChars(n) {
        return this.pos + n <= this.buffer.length;
      }
      setNext(state) {
        this.buffer = this.buffer.substring(this.pos);
        this.pos = 0;
        this.lineEndPos = null;
        this.next = state;
        return null;
      }
      peek(n) {
        return this.buffer.substr(this.pos, n);
      }
      *parseNext(next) {
        switch (next) {
          case "stream":
            return yield* this.parseStream();
          case "line-start":
            return yield* this.parseLineStart();
          case "block-start":
            return yield* this.parseBlockStart();
          case "doc":
            return yield* this.parseDocument();
          case "flow":
            return yield* this.parseFlowCollection();
          case "quoted-scalar":
            return yield* this.parseQuotedScalar();
          case "block-scalar":
            return yield* this.parseBlockScalar();
          case "plain-scalar":
            return yield* this.parsePlainScalar();
        }
      }
      *parseStream() {
        let line = this.getLine();
        if (line === null)
          return this.setNext("stream");
        if (line[0] === cst.BOM) {
          yield* this.pushCount(1);
          line = line.substring(1);
        }
        if (line[0] === "%") {
          let dirEnd = line.length;
          let cs = line.indexOf("#");
          while (cs !== -1) {
            const ch = line[cs - 1];
            if (ch === " " || ch === "	") {
              dirEnd = cs - 1;
              break;
            } else {
              cs = line.indexOf("#", cs + 1);
            }
          }
          while (true) {
            const ch = line[dirEnd - 1];
            if (ch === " " || ch === "	")
              dirEnd -= 1;
            else
              break;
          }
          const n = (yield* this.pushCount(dirEnd)) + (yield* this.pushSpaces(true));
          yield* this.pushCount(line.length - n);
          this.pushNewline();
          return "stream";
        }
        if (this.atLineEnd()) {
          const sp = yield* this.pushSpaces(true);
          yield* this.pushCount(line.length - sp);
          yield* this.pushNewline();
          return "stream";
        }
        yield cst.DOCUMENT;
        return yield* this.parseLineStart();
      }
      *parseLineStart() {
        const ch = this.charAt(0);
        if (!ch && !this.atEnd)
          return this.setNext("line-start");
        if (ch === "-" || ch === ".") {
          if (!this.atEnd && !this.hasChars(4))
            return this.setNext("line-start");
          const s = this.peek(3);
          if ((s === "---" || s === "...") && isEmpty(this.charAt(3))) {
            yield* this.pushCount(3);
            this.indentValue = 0;
            this.indentNext = 0;
            return s === "---" ? "doc" : "stream";
          }
        }
        this.indentValue = yield* this.pushSpaces(false);
        if (this.indentNext > this.indentValue && !isEmpty(this.charAt(1)))
          this.indentNext = this.indentValue;
        return yield* this.parseBlockStart();
      }
      *parseBlockStart() {
        const [ch0, ch1] = this.peek(2);
        if (!ch1 && !this.atEnd)
          return this.setNext("block-start");
        if ((ch0 === "-" || ch0 === "?" || ch0 === ":") && isEmpty(ch1)) {
          const n = (yield* this.pushCount(1)) + (yield* this.pushSpaces(true));
          this.indentNext = this.indentValue + 1;
          this.indentValue += n;
          return "block-start";
        }
        return "doc";
      }
      *parseDocument() {
        yield* this.pushSpaces(true);
        const line = this.getLine();
        if (line === null)
          return this.setNext("doc");
        let n = yield* this.pushIndicators();
        switch (line[n]) {
          case "#":
            yield* this.pushCount(line.length - n);
          // fallthrough
          case void 0:
            yield* this.pushNewline();
            return yield* this.parseLineStart();
          case "{":
          case "[":
            yield* this.pushCount(1);
            this.flowKey = false;
            this.flowLevel = 1;
            return "flow";
          case "}":
          case "]":
            yield* this.pushCount(1);
            return "doc";
          case "*":
            yield* this.pushUntil(isNotAnchorChar);
            return "doc";
          case '"':
          case "'":
            return yield* this.parseQuotedScalar();
          case "|":
          case ">":
            n += yield* this.parseBlockScalarHeader();
            n += yield* this.pushSpaces(true);
            yield* this.pushCount(line.length - n);
            yield* this.pushNewline();
            return yield* this.parseBlockScalar();
          default:
            return yield* this.parsePlainScalar();
        }
      }
      *parseFlowCollection() {
        let nl, sp;
        let indent = -1;
        do {
          nl = yield* this.pushNewline();
          if (nl > 0) {
            sp = yield* this.pushSpaces(false);
            this.indentValue = indent = sp;
          } else {
            sp = 0;
          }
          sp += yield* this.pushSpaces(true);
        } while (nl + sp > 0);
        const line = this.getLine();
        if (line === null)
          return this.setNext("flow");
        if (indent !== -1 && indent < this.indentNext && line[0] !== "#" || indent === 0 && (line.startsWith("---") || line.startsWith("...")) && isEmpty(line[3])) {
          const atFlowEndMarker = indent === this.indentNext - 1 && this.flowLevel === 1 && (line[0] === "]" || line[0] === "}");
          if (!atFlowEndMarker) {
            this.flowLevel = 0;
            yield cst.FLOW_END;
            return yield* this.parseLineStart();
          }
        }
        let n = 0;
        while (line[n] === ",") {
          n += yield* this.pushCount(1);
          n += yield* this.pushSpaces(true);
          this.flowKey = false;
        }
        n += yield* this.pushIndicators();
        switch (line[n]) {
          case void 0:
            return "flow";
          case "#":
            yield* this.pushCount(line.length - n);
            return "flow";
          case "{":
          case "[":
            yield* this.pushCount(1);
            this.flowKey = false;
            this.flowLevel += 1;
            return "flow";
          case "}":
          case "]":
            yield* this.pushCount(1);
            this.flowKey = true;
            this.flowLevel -= 1;
            return this.flowLevel ? "flow" : "doc";
          case "*":
            yield* this.pushUntil(isNotAnchorChar);
            return "flow";
          case '"':
          case "'":
            this.flowKey = true;
            return yield* this.parseQuotedScalar();
          case ":": {
            const next = this.charAt(1);
            if (this.flowKey || isEmpty(next) || next === ",") {
              this.flowKey = false;
              yield* this.pushCount(1);
              yield* this.pushSpaces(true);
              return "flow";
            }
          }
          // fallthrough
          default:
            this.flowKey = false;
            return yield* this.parsePlainScalar();
        }
      }
      *parseQuotedScalar() {
        const quote = this.charAt(0);
        let end = this.buffer.indexOf(quote, this.pos + 1);
        if (quote === "'") {
          while (end !== -1 && this.buffer[end + 1] === "'")
            end = this.buffer.indexOf("'", end + 2);
        } else {
          while (end !== -1) {
            let n = 0;
            while (this.buffer[end - 1 - n] === "\\")
              n += 1;
            if (n % 2 === 0)
              break;
            end = this.buffer.indexOf('"', end + 1);
          }
        }
        const qb = this.buffer.substring(0, end);
        let nl = qb.indexOf("\n", this.pos);
        if (nl !== -1) {
          while (nl !== -1) {
            const cs = this.continueScalar(nl + 1);
            if (cs === -1)
              break;
            nl = qb.indexOf("\n", cs);
          }
          if (nl !== -1) {
            end = nl - (qb[nl - 1] === "\r" ? 2 : 1);
          }
        }
        if (end === -1) {
          if (!this.atEnd)
            return this.setNext("quoted-scalar");
          end = this.buffer.length;
        }
        yield* this.pushToIndex(end + 1, false);
        return this.flowLevel ? "flow" : "doc";
      }
      *parseBlockScalarHeader() {
        this.blockScalarIndent = -1;
        this.blockScalarKeep = false;
        let i = this.pos;
        while (true) {
          const ch = this.buffer[++i];
          if (ch === "+")
            this.blockScalarKeep = true;
          else if (ch > "0" && ch <= "9")
            this.blockScalarIndent = Number(ch) - 1;
          else if (ch !== "-")
            break;
        }
        return yield* this.pushUntil((ch) => isEmpty(ch) || ch === "#");
      }
      *parseBlockScalar() {
        let nl = this.pos - 1;
        let indent = 0;
        let ch;
        loop: for (let i2 = this.pos; ch = this.buffer[i2]; ++i2) {
          switch (ch) {
            case " ":
              indent += 1;
              break;
            case "\n":
              nl = i2;
              indent = 0;
              break;
            case "\r": {
              const next = this.buffer[i2 + 1];
              if (!next && !this.atEnd)
                return this.setNext("block-scalar");
              if (next === "\n")
                break;
            }
            // fallthrough
            default:
              break loop;
          }
        }
        if (!ch && !this.atEnd)
          return this.setNext("block-scalar");
        if (indent >= this.indentNext) {
          if (this.blockScalarIndent === -1)
            this.indentNext = indent;
          else {
            this.indentNext = this.blockScalarIndent + (this.indentNext === 0 ? 1 : this.indentNext);
          }
          do {
            const cs = this.continueScalar(nl + 1);
            if (cs === -1)
              break;
            nl = this.buffer.indexOf("\n", cs);
          } while (nl !== -1);
          if (nl === -1) {
            if (!this.atEnd)
              return this.setNext("block-scalar");
            nl = this.buffer.length;
          }
        }
        let i = nl + 1;
        ch = this.buffer[i];
        while (ch === " ")
          ch = this.buffer[++i];
        if (ch === "	") {
          while (ch === "	" || ch === " " || ch === "\r" || ch === "\n")
            ch = this.buffer[++i];
          nl = i - 1;
        } else if (!this.blockScalarKeep) {
          do {
            let i2 = nl - 1;
            let ch2 = this.buffer[i2];
            if (ch2 === "\r")
              ch2 = this.buffer[--i2];
            const lastChar = i2;
            while (ch2 === " ")
              ch2 = this.buffer[--i2];
            if (ch2 === "\n" && i2 >= this.pos && i2 + 1 + indent > lastChar)
              nl = i2;
            else
              break;
          } while (true);
        }
        yield cst.SCALAR;
        yield* this.pushToIndex(nl + 1, true);
        return yield* this.parseLineStart();
      }
      *parsePlainScalar() {
        const inFlow = this.flowLevel > 0;
        let end = this.pos - 1;
        let i = this.pos - 1;
        let ch;
        while (ch = this.buffer[++i]) {
          if (ch === ":") {
            const next = this.buffer[i + 1];
            if (isEmpty(next) || inFlow && flowIndicatorChars.has(next))
              break;
            end = i;
          } else if (isEmpty(ch)) {
            let next = this.buffer[i + 1];
            if (ch === "\r") {
              if (next === "\n") {
                i += 1;
                ch = "\n";
                next = this.buffer[i + 1];
              } else
                end = i;
            }
            if (next === "#" || inFlow && flowIndicatorChars.has(next))
              break;
            if (ch === "\n") {
              const cs = this.continueScalar(i + 1);
              if (cs === -1)
                break;
              i = Math.max(i, cs - 2);
            }
          } else {
            if (inFlow && flowIndicatorChars.has(ch))
              break;
            end = i;
          }
        }
        if (!ch && !this.atEnd)
          return this.setNext("plain-scalar");
        yield cst.SCALAR;
        yield* this.pushToIndex(end + 1, true);
        return inFlow ? "flow" : "doc";
      }
      *pushCount(n) {
        if (n > 0) {
          yield this.buffer.substr(this.pos, n);
          this.pos += n;
          return n;
        }
        return 0;
      }
      *pushToIndex(i, allowEmpty) {
        const s = this.buffer.slice(this.pos, i);
        if (s) {
          yield s;
          this.pos += s.length;
          return s.length;
        } else if (allowEmpty)
          yield "";
        return 0;
      }
      *pushIndicators() {
        let n = 0;
        loop: while (true) {
          switch (this.charAt(0)) {
            case "!":
              n += yield* this.pushTag();
              n += yield* this.pushSpaces(true);
              continue loop;
            case "&":
              n += yield* this.pushUntil(isNotAnchorChar);
              n += yield* this.pushSpaces(true);
              continue loop;
            case "-":
            // this is an error
            case "?":
            // this is an error outside flow collections
            case ":": {
              const inFlow = this.flowLevel > 0;
              const ch1 = this.charAt(1);
              if (isEmpty(ch1) || inFlow && flowIndicatorChars.has(ch1)) {
                if (!inFlow)
                  this.indentNext = this.indentValue + 1;
                else if (this.flowKey)
                  this.flowKey = false;
                n += yield* this.pushCount(1);
                n += yield* this.pushSpaces(true);
                continue loop;
              }
            }
          }
          break loop;
        }
        return n;
      }
      *pushTag() {
        if (this.charAt(1) === "<") {
          let i = this.pos + 2;
          let ch = this.buffer[i];
          while (!isEmpty(ch) && ch !== ">")
            ch = this.buffer[++i];
          return yield* this.pushToIndex(ch === ">" ? i + 1 : i, false);
        } else {
          let i = this.pos + 1;
          let ch = this.buffer[i];
          while (ch) {
            if (tagChars.has(ch))
              ch = this.buffer[++i];
            else if (ch === "%" && hexDigits.has(this.buffer[i + 1]) && hexDigits.has(this.buffer[i + 2])) {
              ch = this.buffer[i += 3];
            } else
              break;
          }
          return yield* this.pushToIndex(i, false);
        }
      }
      *pushNewline() {
        const ch = this.buffer[this.pos];
        if (ch === "\n")
          return yield* this.pushCount(1);
        else if (ch === "\r" && this.charAt(1) === "\n")
          return yield* this.pushCount(2);
        else
          return 0;
      }
      *pushSpaces(allowTabs) {
        let i = this.pos - 1;
        let ch;
        do {
          ch = this.buffer[++i];
        } while (ch === " " || allowTabs && ch === "	");
        const n = i - this.pos;
        if (n > 0) {
          yield this.buffer.substr(this.pos, n);
          this.pos = i;
        }
        return n;
      }
      *pushUntil(test) {
        let i = this.pos;
        let ch = this.buffer[i];
        while (!test(ch))
          ch = this.buffer[++i];
        return yield* this.pushToIndex(i, false);
      }
    };
    exports.Lexer = Lexer;
  }
});

// node_modules/yaml/dist/parse/line-counter.js
var require_line_counter = __commonJS({
  "node_modules/yaml/dist/parse/line-counter.js"(exports) {
    "use strict";
    var LineCounter = class {
      constructor() {
        this.lineStarts = [];
        this.addNewLine = (offset) => this.lineStarts.push(offset);
        this.linePos = (offset) => {
          let low = 0;
          let high = this.lineStarts.length;
          while (low < high) {
            const mid = low + high >> 1;
            if (this.lineStarts[mid] < offset)
              low = mid + 1;
            else
              high = mid;
          }
          if (this.lineStarts[low] === offset)
            return { line: low + 1, col: 1 };
          if (low === 0)
            return { line: 0, col: offset };
          const start = this.lineStarts[low - 1];
          return { line: low, col: offset - start + 1 };
        };
      }
    };
    exports.LineCounter = LineCounter;
  }
});

// node_modules/yaml/dist/parse/parser.js
var require_parser = __commonJS({
  "node_modules/yaml/dist/parse/parser.js"(exports) {
    "use strict";
    var node_process = __require("process");
    var cst = require_cst();
    var lexer = require_lexer();
    function includesToken(list2, type) {
      for (let i = 0; i < list2.length; ++i)
        if (list2[i].type === type)
          return true;
      return false;
    }
    function findNonEmptyIndex(list2) {
      for (let i = 0; i < list2.length; ++i) {
        switch (list2[i].type) {
          case "space":
          case "comment":
          case "newline":
            break;
          default:
            return i;
        }
      }
      return -1;
    }
    function isFlowToken(token) {
      switch (token?.type) {
        case "alias":
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
        case "flow-collection":
          return true;
        default:
          return false;
      }
    }
    function getPrevProps(parent) {
      switch (parent.type) {
        case "document":
          return parent.start;
        case "block-map": {
          const it = parent.items[parent.items.length - 1];
          return it.sep ?? it.start;
        }
        case "block-seq":
          return parent.items[parent.items.length - 1].start;
        /* istanbul ignore next should not happen */
        default:
          return [];
      }
    }
    function getFirstKeyStartProps(prev) {
      if (prev.length === 0)
        return [];
      let i = prev.length;
      loop: while (--i >= 0) {
        switch (prev[i].type) {
          case "doc-start":
          case "explicit-key-ind":
          case "map-value-ind":
          case "seq-item-ind":
          case "newline":
            break loop;
        }
      }
      while (prev[++i]?.type === "space") {
      }
      return prev.splice(i, prev.length);
    }
    function arrayPushArray(target, source) {
      if (source.length < 1e5)
        Array.prototype.push.apply(target, source);
      else
        for (let i = 0; i < source.length; ++i)
          target.push(source[i]);
    }
    function fixFlowSeqItems(fc) {
      if (fc.start.type === "flow-seq-start") {
        for (const it of fc.items) {
          if (it.sep && !it.value && !includesToken(it.start, "explicit-key-ind") && !includesToken(it.sep, "map-value-ind")) {
            if (it.key)
              it.value = it.key;
            delete it.key;
            if (isFlowToken(it.value)) {
              if (it.value.end)
                arrayPushArray(it.value.end, it.sep);
              else
                it.value.end = it.sep;
            } else
              arrayPushArray(it.start, it.sep);
            delete it.sep;
          }
        }
      }
    }
    var Parser = class {
      /**
       * @param onNewLine - If defined, called separately with the start position of
       *   each new line (in `parse()`, including the start of input).
       */
      constructor(onNewLine) {
        this.atNewLine = true;
        this.atScalar = false;
        this.indent = 0;
        this.offset = 0;
        this.onKeyLine = false;
        this.stack = [];
        this.source = "";
        this.type = "";
        this.lexer = new lexer.Lexer();
        this.onNewLine = onNewLine;
      }
      /**
       * Parse `source` as a YAML stream.
       * If `incomplete`, a part of the last line may be left as a buffer for the next call.
       *
       * Errors are not thrown, but yielded as `{ type: 'error', message }` tokens.
       *
       * @returns A generator of tokens representing each directive, document, and other structure.
       */
      *parse(source, incomplete = false) {
        if (this.onNewLine && this.offset === 0)
          this.onNewLine(0);
        for (const lexeme of this.lexer.lex(source, incomplete))
          yield* this.next(lexeme);
        if (!incomplete)
          yield* this.end();
      }
      /**
       * Advance the parser by the `source` of one lexical token.
       */
      *next(source) {
        this.source = source;
        if (node_process.env.LOG_TOKENS)
          console.log("|", cst.prettyToken(source));
        if (this.atScalar) {
          this.atScalar = false;
          yield* this.step();
          this.offset += source.length;
          return;
        }
        const type = cst.tokenType(source);
        if (!type) {
          const message = `Not a YAML token: ${source}`;
          yield* this.pop({ type: "error", offset: this.offset, message, source });
          this.offset += source.length;
        } else if (type === "scalar") {
          this.atNewLine = false;
          this.atScalar = true;
          this.type = "scalar";
        } else {
          this.type = type;
          yield* this.step();
          switch (type) {
            case "newline":
              this.atNewLine = true;
              this.indent = 0;
              if (this.onNewLine)
                this.onNewLine(this.offset + source.length);
              break;
            case "space":
              if (this.atNewLine && source[0] === " ")
                this.indent += source.length;
              break;
            case "explicit-key-ind":
            case "map-value-ind":
            case "seq-item-ind":
              if (this.atNewLine)
                this.indent += source.length;
              break;
            case "doc-mode":
            case "flow-error-end":
              return;
            default:
              this.atNewLine = false;
          }
          this.offset += source.length;
        }
      }
      /** Call at end of input to push out any remaining constructions */
      *end() {
        while (this.stack.length > 0)
          yield* this.pop();
      }
      get sourceToken() {
        const st = {
          type: this.type,
          offset: this.offset,
          indent: this.indent,
          source: this.source
        };
        return st;
      }
      *step() {
        const top = this.peek(1);
        if (this.type === "doc-end" && top?.type !== "doc-end") {
          while (this.stack.length > 0)
            yield* this.pop();
          this.stack.push({
            type: "doc-end",
            offset: this.offset,
            source: this.source
          });
          return;
        }
        if (!top)
          return yield* this.stream();
        switch (top.type) {
          case "document":
            return yield* this.document(top);
          case "alias":
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return yield* this.scalar(top);
          case "block-scalar":
            return yield* this.blockScalar(top);
          case "block-map":
            return yield* this.blockMap(top);
          case "block-seq":
            return yield* this.blockSequence(top);
          case "flow-collection":
            return yield* this.flowCollection(top);
          case "doc-end":
            return yield* this.documentEnd(top);
        }
        yield* this.pop();
      }
      peek(n) {
        return this.stack[this.stack.length - n];
      }
      *pop(error) {
        const token = error ?? this.stack.pop();
        if (!token) {
          const message = "Tried to pop an empty stack";
          yield { type: "error", offset: this.offset, source: "", message };
        } else if (this.stack.length === 0) {
          yield token;
        } else {
          const top = this.peek(1);
          if (token.type === "block-scalar") {
            token.indent = "indent" in top ? top.indent : 0;
          } else if (token.type === "flow-collection" && top.type === "document") {
            token.indent = 0;
          }
          if (token.type === "flow-collection")
            fixFlowSeqItems(token);
          switch (top.type) {
            case "document":
              top.value = token;
              break;
            case "block-scalar":
              top.props.push(token);
              break;
            case "block-map": {
              const it = top.items[top.items.length - 1];
              if (it.value) {
                top.items.push({ start: [], key: token, sep: [] });
                this.onKeyLine = true;
                return;
              } else if (it.sep) {
                it.value = token;
              } else {
                Object.assign(it, { key: token, sep: [] });
                this.onKeyLine = !it.explicitKey;
                return;
              }
              break;
            }
            case "block-seq": {
              const it = top.items[top.items.length - 1];
              if (it.value)
                top.items.push({ start: [], value: token });
              else
                it.value = token;
              break;
            }
            case "flow-collection": {
              const it = top.items[top.items.length - 1];
              if (!it || it.value)
                top.items.push({ start: [], key: token, sep: [] });
              else if (it.sep)
                it.value = token;
              else
                Object.assign(it, { key: token, sep: [] });
              return;
            }
            /* istanbul ignore next should not happen */
            default:
              yield* this.pop();
              yield* this.pop(token);
          }
          if ((top.type === "document" || top.type === "block-map" || top.type === "block-seq") && (token.type === "block-map" || token.type === "block-seq")) {
            const last = token.items[token.items.length - 1];
            if (last && !last.sep && !last.value && last.start.length > 0 && findNonEmptyIndex(last.start) === -1 && (token.indent === 0 || last.start.every((st) => st.type !== "comment" || st.indent < token.indent))) {
              if (top.type === "document")
                top.end = last.start;
              else
                top.items.push({ start: last.start });
              token.items.splice(-1, 1);
            }
          }
        }
      }
      *stream() {
        switch (this.type) {
          case "directive-line":
            yield { type: "directive", offset: this.offset, source: this.source };
            return;
          case "byte-order-mark":
          case "space":
          case "comment":
          case "newline":
            yield this.sourceToken;
            return;
          case "doc-mode":
          case "doc-start": {
            const doc = {
              type: "document",
              offset: this.offset,
              start: []
            };
            if (this.type === "doc-start")
              doc.start.push(this.sourceToken);
            this.stack.push(doc);
            return;
          }
        }
        yield {
          type: "error",
          offset: this.offset,
          message: `Unexpected ${this.type} token in YAML stream`,
          source: this.source
        };
      }
      *document(doc) {
        if (doc.value)
          return yield* this.lineEnd(doc);
        switch (this.type) {
          case "doc-start": {
            if (findNonEmptyIndex(doc.start) !== -1) {
              yield* this.pop();
              yield* this.step();
            } else
              doc.start.push(this.sourceToken);
            return;
          }
          case "anchor":
          case "tag":
          case "space":
          case "comment":
          case "newline":
            doc.start.push(this.sourceToken);
            return;
        }
        const bv = this.startBlockValue(doc);
        if (bv)
          this.stack.push(bv);
        else {
          yield {
            type: "error",
            offset: this.offset,
            message: `Unexpected ${this.type} token in YAML document`,
            source: this.source
          };
        }
      }
      *scalar(scalar) {
        if (this.type === "map-value-ind") {
          const prev = getPrevProps(this.peek(2));
          const start = getFirstKeyStartProps(prev);
          let sep;
          if (scalar.end) {
            sep = scalar.end;
            sep.push(this.sourceToken);
            delete scalar.end;
          } else
            sep = [this.sourceToken];
          const map = {
            type: "block-map",
            offset: scalar.offset,
            indent: scalar.indent,
            items: [{ start, key: scalar, sep }]
          };
          this.onKeyLine = true;
          this.stack[this.stack.length - 1] = map;
        } else
          yield* this.lineEnd(scalar);
      }
      *blockScalar(scalar) {
        switch (this.type) {
          case "space":
          case "comment":
          case "newline":
            scalar.props.push(this.sourceToken);
            return;
          case "scalar":
            scalar.source = this.source;
            this.atNewLine = true;
            this.indent = 0;
            if (this.onNewLine) {
              let nl = this.source.indexOf("\n") + 1;
              while (nl !== 0) {
                this.onNewLine(this.offset + nl);
                nl = this.source.indexOf("\n", nl) + 1;
              }
            }
            yield* this.pop();
            break;
          /* istanbul ignore next should not happen */
          default:
            yield* this.pop();
            yield* this.step();
        }
      }
      *blockMap(map) {
        const it = map.items[map.items.length - 1];
        switch (this.type) {
          case "newline":
            this.onKeyLine = false;
            if (it.value) {
              const end = "end" in it.value ? it.value.end : void 0;
              const last = Array.isArray(end) ? end[end.length - 1] : void 0;
              if (last?.type === "comment")
                end?.push(this.sourceToken);
              else
                map.items.push({ start: [this.sourceToken] });
            } else if (it.sep) {
              it.sep.push(this.sourceToken);
            } else {
              it.start.push(this.sourceToken);
            }
            return;
          case "space":
          case "comment":
            if (it.value) {
              map.items.push({ start: [this.sourceToken] });
            } else if (it.sep) {
              it.sep.push(this.sourceToken);
            } else {
              if (this.atIndentedComment(it.start, map.indent)) {
                const prev = map.items[map.items.length - 2];
                const end = prev?.value?.end;
                if (Array.isArray(end)) {
                  arrayPushArray(end, it.start);
                  end.push(this.sourceToken);
                  map.items.pop();
                  return;
                }
              }
              it.start.push(this.sourceToken);
            }
            return;
        }
        if (this.indent >= map.indent) {
          const atMapIndent = !this.onKeyLine && this.indent === map.indent;
          const atNextItem = atMapIndent && (it.sep || it.explicitKey) && this.type !== "seq-item-ind";
          let start = [];
          if (atNextItem && it.sep && !it.value) {
            const nl = [];
            for (let i = 0; i < it.sep.length; ++i) {
              const st = it.sep[i];
              switch (st.type) {
                case "newline":
                  nl.push(i);
                  break;
                case "space":
                  break;
                case "comment":
                  if (st.indent > map.indent)
                    nl.length = 0;
                  break;
                default:
                  nl.length = 0;
              }
            }
            if (nl.length >= 2)
              start = it.sep.splice(nl[1]);
          }
          switch (this.type) {
            case "anchor":
            case "tag":
              if (atNextItem || it.value) {
                start.push(this.sourceToken);
                map.items.push({ start });
                this.onKeyLine = true;
              } else if (it.sep) {
                it.sep.push(this.sourceToken);
              } else {
                it.start.push(this.sourceToken);
              }
              return;
            case "explicit-key-ind":
              if (!it.sep && !it.explicitKey) {
                it.start.push(this.sourceToken);
                it.explicitKey = true;
              } else if (atNextItem || it.value) {
                start.push(this.sourceToken);
                map.items.push({ start, explicitKey: true });
              } else {
                this.stack.push({
                  type: "block-map",
                  offset: this.offset,
                  indent: this.indent,
                  items: [{ start: [this.sourceToken], explicitKey: true }]
                });
              }
              this.onKeyLine = true;
              return;
            case "map-value-ind":
              if (it.explicitKey) {
                if (!it.sep) {
                  if (includesToken(it.start, "newline")) {
                    Object.assign(it, { key: null, sep: [this.sourceToken] });
                  } else {
                    const start2 = getFirstKeyStartProps(it.start);
                    this.stack.push({
                      type: "block-map",
                      offset: this.offset,
                      indent: this.indent,
                      items: [{ start: start2, key: null, sep: [this.sourceToken] }]
                    });
                  }
                } else if (it.value) {
                  map.items.push({ start: [], key: null, sep: [this.sourceToken] });
                } else if (includesToken(it.sep, "map-value-ind")) {
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start, key: null, sep: [this.sourceToken] }]
                  });
                } else if (isFlowToken(it.key) && !includesToken(it.sep, "newline")) {
                  const start2 = getFirstKeyStartProps(it.start);
                  const key = it.key;
                  const sep = it.sep;
                  sep.push(this.sourceToken);
                  delete it.key;
                  delete it.sep;
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start: start2, key, sep }]
                  });
                } else if (start.length > 0) {
                  it.sep = it.sep.concat(start, this.sourceToken);
                } else {
                  it.sep.push(this.sourceToken);
                }
              } else {
                if (!it.sep) {
                  Object.assign(it, { key: null, sep: [this.sourceToken] });
                } else if (it.value || atNextItem) {
                  map.items.push({ start, key: null, sep: [this.sourceToken] });
                } else if (includesToken(it.sep, "map-value-ind")) {
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start: [], key: null, sep: [this.sourceToken] }]
                  });
                } else {
                  it.sep.push(this.sourceToken);
                }
              }
              this.onKeyLine = true;
              return;
            case "alias":
            case "scalar":
            case "single-quoted-scalar":
            case "double-quoted-scalar": {
              const fs = this.flowScalar(this.type);
              if (atNextItem || it.value) {
                map.items.push({ start, key: fs, sep: [] });
                this.onKeyLine = true;
              } else if (it.sep) {
                this.stack.push(fs);
              } else {
                Object.assign(it, { key: fs, sep: [] });
                this.onKeyLine = true;
              }
              return;
            }
            default: {
              const bv = this.startBlockValue(map);
              if (bv) {
                if (bv.type === "block-seq") {
                  if (!it.explicitKey && it.sep && !includesToken(it.sep, "newline")) {
                    yield* this.pop({
                      type: "error",
                      offset: this.offset,
                      message: "Unexpected block-seq-ind on same line with key",
                      source: this.source
                    });
                    return;
                  }
                } else if (atMapIndent) {
                  map.items.push({ start });
                }
                this.stack.push(bv);
                return;
              }
            }
          }
        }
        yield* this.pop();
        yield* this.step();
      }
      *blockSequence(seq) {
        const it = seq.items[seq.items.length - 1];
        switch (this.type) {
          case "newline":
            if (it.value) {
              const end = "end" in it.value ? it.value.end : void 0;
              const last = Array.isArray(end) ? end[end.length - 1] : void 0;
              if (last?.type === "comment")
                end?.push(this.sourceToken);
              else
                seq.items.push({ start: [this.sourceToken] });
            } else
              it.start.push(this.sourceToken);
            return;
          case "space":
          case "comment":
            if (it.value)
              seq.items.push({ start: [this.sourceToken] });
            else {
              if (this.atIndentedComment(it.start, seq.indent)) {
                const prev = seq.items[seq.items.length - 2];
                const end = prev?.value?.end;
                if (Array.isArray(end)) {
                  arrayPushArray(end, it.start);
                  end.push(this.sourceToken);
                  seq.items.pop();
                  return;
                }
              }
              it.start.push(this.sourceToken);
            }
            return;
          case "anchor":
          case "tag":
            if (it.value || this.indent <= seq.indent)
              break;
            it.start.push(this.sourceToken);
            return;
          case "seq-item-ind":
            if (this.indent !== seq.indent)
              break;
            if (it.value || includesToken(it.start, "seq-item-ind"))
              seq.items.push({ start: [this.sourceToken] });
            else
              it.start.push(this.sourceToken);
            return;
        }
        if (this.indent > seq.indent) {
          const bv = this.startBlockValue(seq);
          if (bv) {
            this.stack.push(bv);
            return;
          }
        }
        yield* this.pop();
        yield* this.step();
      }
      *flowCollection(fc) {
        const it = fc.items[fc.items.length - 1];
        if (this.type === "flow-error-end") {
          let top;
          do {
            yield* this.pop();
            top = this.peek(1);
          } while (top?.type === "flow-collection");
        } else if (fc.end.length === 0) {
          switch (this.type) {
            case "comma":
            case "explicit-key-ind":
              if (!it || it.sep)
                fc.items.push({ start: [this.sourceToken] });
              else
                it.start.push(this.sourceToken);
              return;
            case "map-value-ind":
              if (!it || it.value)
                fc.items.push({ start: [], key: null, sep: [this.sourceToken] });
              else if (it.sep)
                it.sep.push(this.sourceToken);
              else
                Object.assign(it, { key: null, sep: [this.sourceToken] });
              return;
            case "space":
            case "comment":
            case "newline":
            case "anchor":
            case "tag":
              if (!it || it.value)
                fc.items.push({ start: [this.sourceToken] });
              else if (it.sep)
                it.sep.push(this.sourceToken);
              else
                it.start.push(this.sourceToken);
              return;
            case "alias":
            case "scalar":
            case "single-quoted-scalar":
            case "double-quoted-scalar": {
              const fs = this.flowScalar(this.type);
              if (!it || it.value)
                fc.items.push({ start: [], key: fs, sep: [] });
              else if (it.sep)
                this.stack.push(fs);
              else
                Object.assign(it, { key: fs, sep: [] });
              return;
            }
            case "flow-map-end":
            case "flow-seq-end":
              fc.end.push(this.sourceToken);
              return;
          }
          const bv = this.startBlockValue(fc);
          if (bv)
            this.stack.push(bv);
          else {
            yield* this.pop();
            yield* this.step();
          }
        } else {
          const parent = this.peek(2);
          if (parent.type === "block-map" && (this.type === "map-value-ind" && parent.indent === fc.indent || this.type === "newline" && !parent.items[parent.items.length - 1].sep)) {
            yield* this.pop();
            yield* this.step();
          } else if (this.type === "map-value-ind" && parent.type !== "flow-collection") {
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            fixFlowSeqItems(fc);
            const sep = fc.end.splice(1, fc.end.length);
            sep.push(this.sourceToken);
            const map = {
              type: "block-map",
              offset: fc.offset,
              indent: fc.indent,
              items: [{ start, key: fc, sep }]
            };
            this.onKeyLine = true;
            this.stack[this.stack.length - 1] = map;
          } else {
            yield* this.lineEnd(fc);
          }
        }
      }
      flowScalar(type) {
        if (this.onNewLine) {
          let nl = this.source.indexOf("\n") + 1;
          while (nl !== 0) {
            this.onNewLine(this.offset + nl);
            nl = this.source.indexOf("\n", nl) + 1;
          }
        }
        return {
          type,
          offset: this.offset,
          indent: this.indent,
          source: this.source
        };
      }
      startBlockValue(parent) {
        switch (this.type) {
          case "alias":
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return this.flowScalar(this.type);
          case "block-scalar-header":
            return {
              type: "block-scalar",
              offset: this.offset,
              indent: this.indent,
              props: [this.sourceToken],
              source: ""
            };
          case "flow-map-start":
          case "flow-seq-start":
            return {
              type: "flow-collection",
              offset: this.offset,
              indent: this.indent,
              start: this.sourceToken,
              items: [],
              end: []
            };
          case "seq-item-ind":
            return {
              type: "block-seq",
              offset: this.offset,
              indent: this.indent,
              items: [{ start: [this.sourceToken] }]
            };
          case "explicit-key-ind": {
            this.onKeyLine = true;
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            start.push(this.sourceToken);
            return {
              type: "block-map",
              offset: this.offset,
              indent: this.indent,
              items: [{ start, explicitKey: true }]
            };
          }
          case "map-value-ind": {
            this.onKeyLine = true;
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            return {
              type: "block-map",
              offset: this.offset,
              indent: this.indent,
              items: [{ start, key: null, sep: [this.sourceToken] }]
            };
          }
        }
        return null;
      }
      atIndentedComment(start, indent) {
        if (this.type !== "comment")
          return false;
        if (this.indent <= indent)
          return false;
        return start.every((st) => st.type === "newline" || st.type === "space");
      }
      *documentEnd(docEnd) {
        if (this.type !== "doc-mode") {
          if (docEnd.end)
            docEnd.end.push(this.sourceToken);
          else
            docEnd.end = [this.sourceToken];
          if (this.type === "newline")
            yield* this.pop();
        }
      }
      *lineEnd(token) {
        switch (this.type) {
          case "comma":
          case "doc-start":
          case "doc-end":
          case "flow-seq-end":
          case "flow-map-end":
          case "map-value-ind":
            yield* this.pop();
            yield* this.step();
            break;
          case "newline":
            this.onKeyLine = false;
          // fallthrough
          case "space":
          case "comment":
          default:
            if (token.end)
              token.end.push(this.sourceToken);
            else
              token.end = [this.sourceToken];
            if (this.type === "newline")
              yield* this.pop();
        }
      }
    };
    exports.Parser = Parser;
  }
});

// node_modules/yaml/dist/public-api.js
var require_public_api = __commonJS({
  "node_modules/yaml/dist/public-api.js"(exports) {
    "use strict";
    var composer = require_composer();
    var Document2 = require_Document();
    var errors = require_errors();
    var log = require_log();
    var identity = require_identity();
    var lineCounter = require_line_counter();
    var parser = require_parser();
    function parseOptions(options) {
      const prettyErrors = options.prettyErrors !== false;
      const lineCounter$1 = options.lineCounter || prettyErrors && new lineCounter.LineCounter() || null;
      return { lineCounter: lineCounter$1, prettyErrors };
    }
    function parseAllDocuments(source, options = {}) {
      const { lineCounter: lineCounter2, prettyErrors } = parseOptions(options);
      const parser$1 = new parser.Parser(lineCounter2?.addNewLine);
      const composer$1 = new composer.Composer(options);
      const docs = Array.from(composer$1.compose(parser$1.parse(source)));
      if (prettyErrors && lineCounter2)
        for (const doc of docs) {
          doc.errors.forEach(errors.prettifyError(source, lineCounter2));
          doc.warnings.forEach(errors.prettifyError(source, lineCounter2));
        }
      if (docs.length > 0)
        return docs;
      return Object.assign([], { empty: true }, composer$1.streamInfo());
    }
    function parseDocument2(source, options = {}) {
      const { lineCounter: lineCounter2, prettyErrors } = parseOptions(options);
      const parser$1 = new parser.Parser(lineCounter2?.addNewLine);
      const composer$1 = new composer.Composer(options);
      let doc = null;
      for (const _doc of composer$1.compose(parser$1.parse(source), true, source.length)) {
        if (!doc)
          doc = _doc;
        else if (doc.options.logLevel !== "silent") {
          doc.errors.push(new errors.YAMLParseError(_doc.range.slice(0, 2), "MULTIPLE_DOCS", "Source contains multiple documents; please use YAML.parseAllDocuments()"));
          break;
        }
      }
      if (prettyErrors && lineCounter2) {
        doc.errors.forEach(errors.prettifyError(source, lineCounter2));
        doc.warnings.forEach(errors.prettifyError(source, lineCounter2));
      }
      return doc;
    }
    function parse(src, reviver, options) {
      let _reviver = void 0;
      if (typeof reviver === "function") {
        _reviver = reviver;
      } else if (options === void 0 && reviver && typeof reviver === "object") {
        options = reviver;
      }
      const doc = parseDocument2(src, options);
      if (!doc)
        return null;
      doc.warnings.forEach((warning) => log.warn(doc.options.logLevel, warning));
      if (doc.errors.length > 0) {
        if (doc.options.logLevel !== "silent")
          throw doc.errors[0];
        else
          doc.errors = [];
      }
      return doc.toJS(Object.assign({ reviver: _reviver }, options));
    }
    function stringify(value, replacer, options) {
      let _replacer = null;
      if (typeof replacer === "function" || Array.isArray(replacer)) {
        _replacer = replacer;
      } else if (options === void 0 && replacer) {
        options = replacer;
      }
      if (typeof options === "string")
        options = options.length;
      if (typeof options === "number") {
        const indent = Math.round(options);
        options = indent < 1 ? void 0 : indent > 8 ? { indent: 8 } : { indent };
      }
      if (value === void 0) {
        const { keepUndefined } = options ?? replacer ?? {};
        if (!keepUndefined)
          return void 0;
      }
      if (identity.isDocument(value) && !_replacer)
        return value.toString(options);
      return new Document2.Document(value, _replacer, options).toString(options);
    }
    exports.parse = parse;
    exports.parseAllDocuments = parseAllDocuments;
    exports.parseDocument = parseDocument2;
    exports.stringify = stringify;
  }
});

// node_modules/yaml/dist/index.js
var require_dist = __commonJS({
  "node_modules/yaml/dist/index.js"(exports) {
    "use strict";
    var composer = require_composer();
    var Document2 = require_Document();
    var Schema = require_Schema();
    var errors = require_errors();
    var Alias = require_Alias();
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var cst = require_cst();
    var lexer = require_lexer();
    var lineCounter = require_line_counter();
    var parser = require_parser();
    var publicApi = require_public_api();
    var visit = require_visit();
    exports.Composer = composer.Composer;
    exports.Document = Document2.Document;
    exports.Schema = Schema.Schema;
    exports.YAMLError = errors.YAMLError;
    exports.YAMLParseError = errors.YAMLParseError;
    exports.YAMLWarning = errors.YAMLWarning;
    exports.Alias = Alias.Alias;
    exports.isAlias = identity.isAlias;
    exports.isCollection = identity.isCollection;
    exports.isDocument = identity.isDocument;
    exports.isMap = identity.isMap;
    exports.isNode = identity.isNode;
    exports.isPair = identity.isPair;
    exports.isScalar = identity.isScalar;
    exports.isSeq = identity.isSeq;
    exports.Pair = Pair.Pair;
    exports.Scalar = Scalar.Scalar;
    exports.YAMLMap = YAMLMap.YAMLMap;
    exports.YAMLSeq = YAMLSeq.YAMLSeq;
    exports.CST = cst;
    exports.Lexer = lexer.Lexer;
    exports.LineCounter = lineCounter.LineCounter;
    exports.Parser = parser.Parser;
    exports.parse = publicApi.parse;
    exports.parseAllDocuments = publicApi.parseAllDocuments;
    exports.parseDocument = publicApi.parseDocument;
    exports.stringify = publicApi.stringify;
    exports.visit = visit.visit;
    exports.visitAsync = visit.visitAsync;
  }
});

// src/cli/index.ts
import { realpathSync as realpathSync7, statSync as statSync10 } from "node:fs";
import { resolve as resolvePath3 } from "node:path";
import { fileURLToPath as fileURLToPath2 } from "node:url";
import { parseArgs as parseArgs2 } from "node:util";

// src/core/errors.ts
var CliError = class extends Error {
  exitCode;
  constructor(message, exitCode) {
    super(message);
    this.name = "CliError";
    this.exitCode = exitCode;
  }
};

// src/core/usage.ts
var HOOK_DETAILS = "<hook details>";
var USAGE = `Usage: chochin [-C <dir>] <command>

  repos                                 the git repos up to two levels below, then the one holding this
                                        folder, numbered and marked "uses chochin" or "not set up"
  init [<dir>...]                       set up the git repo holding each <dir> (default: this one):
                                        .chochin.yaml and docs/chochin/tags.yaml; never overwrites a file

  list [--tag t]... [--status s]        records, newest first (default status: accepted,undecided)
  search <text> [--tag t]... [--status s] [--all]
                                        the 10 best records (--all: every match): each word scores a
                                        title hit 3, Decision/Context/Reuse or tag keyword 2, other
                                        sections 1, times its rarity (a word in every record counts least)
  for <path>...                         records that apply to these files (scope or marker)
  for --diff <ref>                      records that apply to the changes since the merge base with <ref>
  for --diff <ref> --markdown [--link-base <url>]
                                        the PR comment: records the diff adds or changes, records that
                                        apply, stale markers; prints nothing when there are none
  show <slug>...                        a record in full, after its file path
  refs <slug>                           every in-code marker for a record
  new <slug> [--status undecided] [--supersedes <old>]
                                        write an untagged record template to docs/chochin/adr/<slug>.md, and
                                        name up to 5 records that score at least a third of what one with
                                        every slug word in every field would
  supersede <old> <new>                 mark <old> superseded by <new>, linking both sides
  set <slug> [--tags a,b] [--scope <glob>]... [--exemplar <path>[#symbol]]... [--no-exemplars]
                                        replace a record's tags, scope or exemplars, validated first;
                                        --tags prints the tag ranking and warns when none of a tag's
                                        words appear in the record
  deprecate <slug> --reason "<text>"    withdraw a record with no replacement
  resolve <slug>                        turn an undecided record into an accepted template to fill in
  lint [--base <ref>]                   validate records, tags and markers
  comments [<path>...]                  comment blocks longer than comments.max-lines (API docs skipped)
  comments --diff <ref>                 the same, for blocks with a line changed since the merge base
  comments --why [<text>]               comments starting with the why tag, filtered by every word of <text>

  tags                                  the tag vocabulary: name, record count, what it covers, keywords
  tags suggest <slug>                   tags whose name or keywords appear in a record, best first
  tags add <name> --covers "<text>" --keywords a,b
  tags edit <name> [--covers "<text>"] [--add a,b] [--remove c]
  tags merge <from> <into>              retag records from <from> to <into>; renames if <into> is new
  tags remove <name>                    delete a tag no record uses

  hook <event> [--harness <name>]       run an agent lifecycle hook on the JSON input from stdin:
${HOOK_DETAILS}

--status takes "all" or a comma list of accepted, undecided, superseded, deprecated.
--tag matches records with any of the given tags. A search term that is a tag or one of its keywords
(or a plural, -ed or -ing form of one) also finds that tag's records, counting like a Decision hit. search then names the
terms that found no tag: add one to a tag once it led you to a record another way.`;
var DETAIL_INDENT = " ".repeat(40);
var DETAIL_WIDTH = 104;
function wrapList(words) {
  const parts = words.map((w, i) => i === words.length - 1 ? w : i === words.length - 2 ? `${w} or` : `${w},`);
  const lines = [];
  let line = "";
  for (const part of parts) {
    if (line && DETAIL_INDENT.length + line.length + 1 + part.length > DETAIL_WIDTH) {
      lines.push(line);
      line = part;
    } else line = line ? `${line} ${part}` : part;
  }
  if (line) lines.push(line);
  return lines.map((l) => DETAIL_INDENT + l);
}
function renderUsage(events, harnesses, defaultHarness) {
  const details = [
    ...wrapList(events),
    `${DETAIL_INDENT}(harnesses: ${harnesses.join(", ")}; default harness: ${defaultHarness})`
  ];
  return USAGE.replace(HOOK_DETAILS, details.join("\n"));
}
var READ_COMMANDS = ["search", "for", "show", "refs"];
function readCommands(cliCmd = "chochin") {
  const entries = [];
  for (const line of USAGE.split("\n")) {
    if (/^  \S/.test(line)) entries.push([line]);
    else if (/^ {3,}\S/.test(line) && entries.length > 0) entries[entries.length - 1].push(line);
    else if (line.trim() === "") entries.push([]);
  }
  return entries.filter((e) => e.length > 0 && READ_COMMANDS.includes(e[0].trim().split(/\s+/)[0]) && !e[0].includes("--markdown")).flatMap(([head, ...rest]) => [head.replace(/^  /, `  ${cliCmd} `), ...rest]);
}

// src/hooks/adapters/agy.ts
import { createHash as createHash6 } from "node:crypto";
import { isAbsolute as isAbsolute5, resolve as resolve5 } from "node:path";

// src/core/runtime.ts
import { basename } from "node:path";
import { fileURLToPath } from "node:url";
function bundlePath() {
  const self = fileURLToPath(import.meta.url);
  return basename(self) === "chochin.mjs" ? self : fileURLToPath(new URL("../../plugins/chochin/lib/chochin.mjs", import.meta.url));
}

// src/hooks/engine.ts
import { createHash as createHash5 } from "node:crypto";
import { existsSync as existsSync11 } from "node:fs";
import { join as join18 } from "node:path";

// src/core/config.ts
var import_picomatch = __toESM(require_picomatch2(), 1);
import { existsSync as existsSync3, readFileSync as readFileSync2, realpathSync as realpathSync3, statSync as statSync2 } from "node:fs";
import { isAbsolute as isAbsolute2, join as join3, relative as relative2 } from "node:path";

// src/core/fs.ts
var import_yaml = __toESM(require_dist(), 1);
import { closeSync, fstatSync, openSync, readFileSync, readSync } from "node:fs";
var YAML_STYLE = { flowCollectionPadding: false, lineWidth: 0 };
var BINARY_PROBE_BYTES = 8192;
function readTextFile(absPath) {
  let fd = null;
  try {
    fd = openSync(absPath, "r");
    if (!fstatSync(fd).isFile()) return null;
    const probe = Buffer.allocUnsafe(BINARY_PROBE_BYTES);
    let probeRead = 0;
    while (probeRead < BINARY_PROBE_BYTES) {
      const n = readSync(fd, probe, probeRead, BINARY_PROBE_BYTES - probeRead, null);
      if (n === 0) break;
      probeRead += n;
    }
    const head = probe.subarray(0, probeRead);
    if (head.includes(0)) return null;
    if (probeRead < BINARY_PROBE_BYTES) return head.toString("utf8");
    const rest = readFileSync(fd);
    return rest.length === 0 ? head.toString("utf8") : Buffer.concat([head, rest]).toString("utf8");
  } catch {
    return null;
  } finally {
    if (fd !== null) {
      try {
        closeSync(fd);
      } catch {
      }
    }
  }
}
function parseYaml(text) {
  const doc = (0, import_yaml.parseDocument)(text);
  if (doc.errors.length > 0) return { doc, data: null };
  try {
    return { doc, data: doc.toJS() };
  } catch (err) {
    const message = (err instanceof Error ? err.message : String(err)).split("\n")[0];
    const alias = /^Unresolved alias[^:]*: (.+)$/.exec(message)?.[1];
    const hint = alias === void 0 ? "" : `; a value that starts with * must be quoted, as in "*${alias}"`;
    doc.errors.push(new import_yaml.YAMLParseError([0, 0], "BAD_ALIAS", `${message}${hint}`));
    return { doc, data: null };
  }
}
function parseFrontmatter(text) {
  const normalized = text.replace(/\r\n/g, "\n");
  const match = /^---\n([\s\S]*?\n)?---[ \t]*(?:\n|$)/.exec(normalized);
  const frontmatterRaw = match ? match[1] ?? "" : null;
  const body = match ? normalized.slice(match[0].length) : normalized;
  const { doc, data: parsed } = frontmatterRaw === null ? { doc: null, data: null } : parseYaml(frontmatterRaw);
  const data = parsed !== null && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  return { frontmatterRaw, body, doc, data };
}

// src/core/git.ts
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, realpathSync, statSync } from "node:fs";
import { join } from "node:path";
var rootCache = /* @__PURE__ */ new Map();
function getErrorField(err, key) {
  if (typeof err === "object" && err !== null && key in err) {
    return err[key];
  }
  return void 0;
}
var SAFE_CONFIG = ["--no-optional-locks", "-c", "core.fsmonitor=false"];
function git(args, cwd) {
  try {
    return execFileSync("git", [...SAFE_CONFIG, ...args], {
      cwd,
      encoding: "utf8",
      maxBuffer: 256 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"]
    });
  } catch (e) {
    const rawStderr = getErrorField(e, "stderr");
    const stderr = typeof rawStderr === "string" ? rawStderr.trim() : "";
    throw new CliError(`git ${args.join(" ")} failed${stderr ? `: ${stderr}` : ""}`, 1);
  }
}
function ignoredPaths(root, rels) {
  if (rels.length === 0) return /* @__PURE__ */ new Set();
  try {
    const out = execFileSync("git", [...SAFE_CONFIG, "check-ignore", "-z", "--stdin"], {
      cwd: root,
      encoding: "utf8",
      input: `${rels.join("\0")}\0`,
      maxBuffer: 64 * 1024 * 1024,
      stdio: ["pipe", "pipe", "pipe"]
    });
    return new Set(splitNul(out));
  } catch (e) {
    if (getErrorField(e, "status") === 1) return /* @__PURE__ */ new Set();
    const rawStderr = getErrorField(e, "stderr");
    const stderr = typeof rawStderr === "string" ? rawStderr.trim() : "";
    throw new CliError(`git check-ignore failed${stderr ? `: ${stderr}` : ""}`, 1);
  }
}
function splitNul(out) {
  return out.split("\0").filter(Boolean);
}
function repoRoot(cwd) {
  let key = cwd;
  try {
    key = realpathSync.native(cwd);
  } catch {
  }
  const cached = rootCache.get(key);
  if (cached && existsSync(join(cached, ".git"))) return cached;
  const resolved = realpathSync.native(git(["rev-parse", "--show-toplevel"], key).trim());
  rootCache.set(key, resolved);
  rootCache.set(resolved, resolved);
  return resolved;
}
function reposUnder(dir, depth, isRepo) {
  if (depth === 0) return [];
  let names;
  try {
    names = readdirSync(dir);
  } catch {
    return [];
  }
  return names.filter((name) => !name.startsWith(".") && name !== "node_modules").map((name) => join(dir, name)).filter((path) => {
    try {
      return statSync(path).isDirectory();
    } catch {
      return false;
    }
  }).flatMap((path) => isRepo(path) ? [path] : reposUnder(path, depth - 1, isRepo));
}
function listFiles(root) {
  const files = splitNul(git(["ls-files", "-z", "--cached", "--others", "--exclude-standard"], root));
  return [...new Set(files)].filter((f) => existsSync(join(root, f)));
}
function untrackedFiles(root) {
  return splitNul(git(["ls-files", "-z", "--others", "--exclude-standard"], root));
}
function resolveHead(root) {
  try {
    return git(["rev-parse", "--verify", "HEAD"], root).trim() || null;
  } catch {
    return null;
  }
}
function mergeBase(root, ref) {
  return git(["merge-base", ref, "HEAD"], root).trim();
}
function changedFiles(root, ref) {
  const base = mergeBase(root, ref);
  const changed = splitNul(git(["diff", "-z", "--name-only", base], root));
  const untracked = untrackedFiles(root);
  return [.../* @__PURE__ */ new Set([...changed, ...untracked])];
}
function filesAt(root, commit, dir) {
  return splitNul(git(["ls-tree", "-z", "--name-only", commit, `${dir}/`], root));
}
function showAt(root, commit, path) {
  return git(["show", `${commit}:${path}`], root);
}
function gitGrep(root, posixPattern) {
  let out;
  try {
    out = execFileSync(
      "git",
      [...SAFE_CONFIG, "-c", "core.quotepath=false", "grep", "-n", "-I", "-E", "-z", "--no-color", "--no-column", "--", posixPattern],
      {
        cwd: root,
        encoding: "utf8",
        maxBuffer: 256 * 1024 * 1024,
        stdio: ["ignore", "pipe", "pipe"]
      }
    );
  } catch (e) {
    if (getErrorField(e, "status") === 1) return [];
    return null;
  }
  const hits = [];
  for (const raw of out.split("\n")) {
    if (!raw) continue;
    const first = raw.indexOf("\0");
    if (first < 0) continue;
    const second = raw.indexOf("\0", first + 1);
    if (second < 0) continue;
    const file = raw.slice(0, first);
    const line = Number(raw.slice(first + 1, second));
    const content = raw.slice(second + 1).replace(/\r$/, "");
    if (file && Number.isInteger(line) && line > 0) hits.push({ file, line, content });
  }
  return hits;
}

// src/core/paths.ts
import { existsSync as existsSync2, realpathSync as realpathSync2 } from "node:fs";
import { dirname, isAbsolute, join as join2, relative, resolve } from "node:path";
function toPosix(value) {
  return value.split("\\").join("/");
}
function normalizeRepoPath(value) {
  let out = toPosix(value.trim());
  while (out.startsWith("./")) out = out.slice(2);
  return out;
}
function isWithinRoot(rel) {
  return rel !== ".." && !rel.startsWith("../") && !rel.startsWith("..\\") && !isAbsolute(rel);
}
function resolveFrom(base, path) {
  if (isAbsolute(path)) return resolve(path);
  return base ? resolve(base, path) : null;
}
function existingDir(abs) {
  let dir = dirname(abs);
  while (!existsSync2(dir)) {
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
  return dir;
}
function resolveRealPath(abs) {
  try {
    if (existsSync2(abs)) return realpathSync2.native(abs);
    const near = existingDir(abs);
    if (!near || !existsSync2(near)) return null;
    const dir = realpathSync2.native(near);
    return join2(dir, relative(near, abs));
  } catch {
    return null;
  }
}

// src/core/config.ts
var CONFIG_FILE = ".chochin.yaml";
var DEFAULT_RECORDS = "docs/chochin/adr";
var DEFAULT_TAGS = "docs/chochin/tags.yaml";
var COMMENT_DEFAULTS = {
  rule: null,
  maxLines: 2,
  near: 13,
  whyTag: "WHY:",
  exempt: []
};
var BRIEFING_DEFAULTS = {
  broadFiles: 30,
  broadOnRead: "all",
  massChange: 30
};
var DEFAULTS = {
  records: DEFAULT_RECORDS,
  tags: DEFAULT_TAGS,
  marker: "ADR",
  comments: null,
  skip: [],
  briefing: BRIEFING_DEFAULTS
};
var cache = /* @__PURE__ */ new Map();
function findRoot(dir) {
  let root;
  try {
    root = repoRoot(dir);
  } catch {
    return null;
  }
  return existsSync3(join3(root, CONFIG_FILE)) ? root : null;
}
function locate(cwd, path) {
  const abs = resolveFrom(cwd, path);
  if (!abs) return null;
  const real = resolveRealPath(abs);
  if (!real) return null;
  let dir = null;
  try {
    dir = existsSync3(real) && statSync2(real).isDirectory() ? real : existingDir(real);
  } catch {
    dir = existingDir(real);
  }
  if (!dir || !existsSync3(dir)) return null;
  const root = findRoot(dir);
  if (!root) return null;
  const rel = relative2(root, real);
  if (!isWithinRoot(rel)) return null;
  return { root, rel: toPosix(rel) };
}
function isRepoPath(value) {
  if (typeof value !== "string") return false;
  const normalized = normalizeRepoPath(value);
  if (normalized === "" || isAbsolute2(normalized)) return false;
  const stripped = normalized.replace(/\/+$/, "");
  if (stripped === "") return false;
  const segments2 = stripped.split("/");
  return !segments2.some((seg) => seg === "" || seg === "." || seg === "..");
}
var COMMENT_KEYS = ["rule", "max-lines", "near", "why-tag", "exempt"];
function isInt(value, min) {
  return typeof value === "number" && Number.isInteger(value) && value >= min;
}
function readComments(value, errors) {
  const comments = { ...COMMENT_DEFAULTS, exempt: [...COMMENT_DEFAULTS.exempt] };
  let ruleErrorIndex = null;
  if (value === null) return { comments, ruleErrorIndex };
  if (typeof value !== "object" || Array.isArray(value)) {
    errors.push("comments must be a map of settings");
    return { comments, ruleErrorIndex };
  }
  for (const [key, v] of Object.entries(value)) {
    const e = (m) => errors.push(`comments.${key} ${m}`);
    if (key === "rule") {
      const normalized = isRepoPath(v) ? normalizeRepoPath(v) : "";
      if (normalized !== "" && !normalized.endsWith("/")) {
        comments.rule = normalized;
        ruleErrorIndex = errors.length;
      } else e("must be a file path inside the repo");
    } else if (key === "max-lines") {
      if (isInt(v, 1)) comments.maxLines = v;
      else e("must be a whole number of at least 1");
    } else if (key === "near") {
      if (isInt(v, 0)) comments.near = v;
      else e("must be a whole number of at least 0");
    } else if (key === "why-tag") {
      if (typeof v === "string" && v.trim() !== "") comments.whyTag = v.trim();
      else e("must be some text");
    } else if (key === "exempt") {
      if (Array.isArray(v) && v.every((p) => typeof p === "string" && p.trim() !== "")) {
        comments.exempt = v.map((p) => p.trim());
      } else e("must be a list of comment starts");
    } else {
      errors.push(`unknown setting comments.${key}; expected one of: ${COMMENT_KEYS.join(", ")}`);
    }
  }
  return { comments, ruleErrorIndex };
}
var BRIEFING_KEYS = ["broad-files", "broad-on-read", "mass-change"];
var BROAD_ON_READ_VALUES = ["all", "keywords", "skip"];
function readBriefing(value, errors) {
  const briefing = { ...BRIEFING_DEFAULTS };
  if (value === null) return briefing;
  if (typeof value !== "object" || Array.isArray(value)) {
    errors.push("briefing must be a map of settings");
    return briefing;
  }
  for (const [key, v] of Object.entries(value)) {
    if (key === "broad-files") {
      if (isInt(v, 0)) briefing.broadFiles = v;
      else errors.push(`briefing.${key} must be a whole number of at least 0`);
    } else if (key === "broad-on-read") {
      if (typeof v === "string" && BROAD_ON_READ_VALUES.includes(v)) {
        briefing.broadOnRead = v;
      } else {
        errors.push(`briefing.${key} must be one of: ${BROAD_ON_READ_VALUES.join(", ")}`);
      }
    } else if (key === "mass-change") {
      if (isInt(v, 1)) briefing.massChange = v;
      else errors.push(`briefing.${key} must be a whole number of at least 1`);
    } else {
      errors.push(`unknown setting briefing.${key}; expected one of: ${BRIEFING_KEYS.join(", ")}`);
    }
  }
  return briefing;
}
function readConfig(root) {
  let key = root;
  try {
    key = realpathSync3.native(root);
  } catch {
  }
  const cfgPath = join3(key, CONFIG_FILE);
  const st = statSync2(cfgPath);
  let entry = cache.get(key);
  if (!entry || entry.mtimeMs !== st.mtimeMs || entry.size !== st.size) {
    const errors = [];
    const cfg = { ...DEFAULTS, skip: [], briefing: { ...BRIEFING_DEFAULTS } };
    let recordsOverridden = false;
    let tagsOverridden = false;
    let ruleErrorIndex = null;
    const { doc, data: raw } = parseYaml(readFileSync2(cfgPath, "utf8"));
    if (doc.errors.length > 0) errors.push(doc.errors[0].message.split("\n")[0]);
    else if (raw !== null && (typeof raw !== "object" || Array.isArray(raw))) errors.push("must be a map of settings");
    else {
      const entries = raw === null ? [] : Object.entries(raw);
      for (const [setting, value] of entries) {
        if (setting === "records") {
          if (isRepoPath(value)) {
            cfg.records = normalizeRepoPath(value).replace(/\/+$/, "");
            recordsOverridden = true;
          } else errors.push("records must be a path inside the repo");
        } else if (setting === "tags") {
          const normalized = isRepoPath(value) ? normalizeRepoPath(value) : "";
          if (normalized !== "" && !normalized.endsWith("/")) {
            cfg.tags = normalized;
            tagsOverridden = true;
          } else errors.push("tags must be a file path inside the repo");
        } else if (setting === "marker") {
          if (typeof value === "string" && /^[^\s:]+$/.test(value)) cfg.marker = value;
          else errors.push("marker must be one word with no colon, like ADR");
        } else if (setting === "comments") {
          const parsed = readComments(value, errors);
          cfg.comments = parsed.comments;
          ruleErrorIndex = parsed.ruleErrorIndex;
        } else if (setting === "briefing") {
          cfg.briefing = readBriefing(value, errors);
        } else if (setting === "skip") {
          if (Array.isArray(value) && value.every(isRepoPath)) {
            cfg.skip = value.map((p) => normalizeRepoPath(p));
          } else errors.push("skip must be a list of paths inside the repo");
        } else {
          errors.push(`unknown setting ${setting}; expected one of: ${Object.keys(DEFAULTS).join(", ")}`);
        }
      }
    }
    if (recordsOverridden && !tagsOverridden) {
      cfg.tags = `${cfg.records}/tags.yaml`;
    }
    entry = { mtimeMs: st.mtimeMs, size: st.size, config: cfg, errors, ruleErrorIndex };
    cache.set(key, entry);
  }
  const rule = entry.config.comments?.rule ?? null;
  if (rule !== null) {
    let ruleError = null;
    try {
      if (!statSync2(join3(key, rule)).isFile()) {
        ruleError = `comments.rule ${rule} must be a file`;
      }
    } catch {
      ruleError = `comments.rule ${rule} doesn't exist`;
    }
    if (ruleError !== null) {
      const errors = [...entry.errors];
      const at = entry.ruleErrorIndex ?? errors.length;
      errors.splice(at, 0, ruleError);
      return {
        config: {
          ...entry.config,
          comments: entry.config.comments ? { ...entry.config.comments, rule: null } : null
        },
        errors
      };
    }
  }
  return { config: entry.config, errors: [...entry.errors] };
}
function config(root) {
  const { config: cfg, errors } = readConfig(root);
  if (errors.length > 0) throw new CliError(errors.map((e) => `${CONFIG_FILE}: ${e}`).join("\n"), 1);
  return cfg;
}
var recordDir = (root) => config(root).records;
var tagsFile = (root) => config(root).tags;
function commentSettings(root) {
  return config(root).comments ?? COMMENT_DEFAULTS;
}
var GLOB_CHARS = /[*?[\]{}]/;
var skipMatchers = /* @__PURE__ */ new Map();
function skipMatcher(glob) {
  let isMatch = skipMatchers.get(glob);
  if (!isMatch) {
    isMatch = (0, import_picomatch.default)(glob, { dot: true });
    skipMatchers.set(glob, isMatch);
  }
  return isMatch;
}
function isSkippedPath(skip, file) {
  const rel = normalizeRepoPath(file);
  if (rel === CONFIG_FILE) return true;
  return skip.some((entry) => {
    const clean = entry.replace(/\/+$/, "");
    if (!GLOB_CHARS.test(clean)) return rel === clean || rel.startsWith(`${clean}/`);
    const isMatch = skipMatcher(clean);
    if (isMatch(rel)) return true;
    for (let at = rel.lastIndexOf("/"); at > 0; at = rel.lastIndexOf("/", at - 1)) {
      if (isMatch(rel.slice(0, at))) return true;
    }
    return false;
  });
}

// src/records/match.ts
var import_picomatch3 = __toESM(require_picomatch2(), 1);
import { existsSync as existsSync6 } from "node:fs";
import { join as join8 } from "node:path";

// src/scan/markers.ts
import { join as join4 } from "node:path";

// src/core/regex.ts
function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// src/scan/markers.ts
function markerPattern(marker) {
  return new RegExp(`(?<!\\w)${escapeRegExp(marker)} ([a-z0-9]+(?:-[a-z0-9]+)*):`, "g");
}
function markerPosixPattern(marker) {
  return `${escapeRegExp(marker)} [a-z0-9]+(-[a-z0-9]+)*:`;
}
function isScanned(cfg, file) {
  return !file.startsWith(`${cfg.records}/`) && file !== cfg.tags && !isSkippedPath(cfg.skip, file);
}
function extractLineMarkers(file, lineNum, line, pattern) {
  const found = [];
  pattern.lastIndex = 0;
  for (const m of line.matchAll(pattern)) {
    const text = line.slice(m.index).replace(/\s*(\*\/|-->)\s*$/, "").trim();
    found.push({ file, line: lineNum, slug: m[1], text });
  }
  return found;
}
function parseMarkers(file, content, marker = "ADR") {
  const pattern = typeof marker === "string" ? markerPattern(marker) : marker;
  const found = [];
  const lines = content.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    found.push(...extractLineMarkers(file, i + 1, lines[i], pattern));
  }
  return found;
}
function scanFile(root, file, compiled) {
  const text = readTextFile(join4(root, file));
  if (text === null) return [];
  return parseMarkers(file, text, compiled);
}
function scanMarkers(root, files) {
  if (files.length === 0) return [];
  const cfg = config(root);
  const scanned = files.filter((f) => isScanned(cfg, f));
  if (scanned.length === 0) return [];
  const pattern = markerPattern(cfg.marker);
  return scanned.flatMap((f) => scanFile(root, f, pattern));
}
function scanAllMarkers(root) {
  const cfg = config(root);
  const pattern = markerPattern(cfg.marker);
  const grepHits = gitGrep(root, markerPosixPattern(cfg.marker));
  if (grepHits === null) {
    return listFiles(root).filter((f) => isScanned(cfg, f)).flatMap((f) => scanFile(root, f, pattern));
  }
  const found = [];
  for (const hit of grepHits) {
    if (!isScanned(cfg, hit.file)) continue;
    found.push(...extractLineMarkers(hit.file, hit.line, hit.content, pattern));
  }
  for (const file of untrackedFiles(root)) {
    if (!isScanned(cfg, file)) continue;
    found.push(...scanFile(root, file, pattern));
  }
  return found;
}

// src/records/record.ts
var import_yaml2 = __toESM(require_dist(), 1);
var STATUSES = ["accepted", "undecided", "superseded", "deprecated"];
var FRONTMATTER_KEYS = [
  "status",
  "date",
  "tags",
  "scope",
  "exemplars",
  "supersedes",
  "superseded-by"
];
function sectionContent(body) {
  return body.replace(/<!--[\s\S]*?-->/g, "").trim();
}
var SUMMARY_MAX = 300;
var BRIEFING_DECISION_MAX = 1200;
function codeSpans(text) {
  const runs = [];
  for (const m of text.matchAll(/`+/g)) runs.push([m.index, m[0].length]);
  const spans = [];
  for (let i = 0; i < runs.length; i++) {
    const [start, len] = runs[i];
    const close = runs.findIndex(([, l], j) => j > i && l === len);
    if (close === -1) continue;
    spans.push([start, runs[close][0] + len]);
    i = close;
  }
  return spans;
}
function truncateLine(line, max, spans) {
  if (line.length <= max) return line;
  const spanAt = (i) => spans.find(([s, e]) => i >= s && i < e);
  const limit = max - 2;
  let cut = line.lastIndexOf(" ", limit);
  if (cut <= 0) cut = limit;
  let head = line.slice(0, cut).trimEnd();
  const open = spanAt(cut - 1);
  if (open && open[1] > cut) {
    const ticks = /^`+/.exec(line.slice(open[0]))?.[0] ?? "`";
    head += ticks;
  }
  return `${head}\u2026`;
}
function summaryLine(flat) {
  const spans = codeSpans(flat);
  const spanAt = (i) => spans.find(([s, e]) => i >= s && i < e);
  let line = flat;
  for (const m of flat.matchAll(/[.!?](?=\s|$)/g)) {
    if (spanAt(m.index)) continue;
    line = flat.slice(0, m.index + 1);
    break;
  }
  return truncateLine(line, SUMMARY_MAX, spans);
}
function decisionLine(flat) {
  return truncateLine(flat, BRIEFING_DECISION_MAX, codeSpans(flat));
}
function isRecordStatus(value) {
  return typeof value === "string" && STATUSES.includes(value);
}
function frontmatterText(doc) {
  if ((0, import_yaml2.isMap)(doc.contents)) {
    const rank = (pair) => {
      const key = String((0, import_yaml2.isScalar)(pair.key) ? pair.key.value : pair.key);
      const i = FRONTMATTER_KEYS.indexOf(key);
      return i === -1 ? FRONTMATTER_KEYS.length : i;
    };
    doc.contents.items.sort((a, b) => rank(a) - rank(b));
  }
  return doc.toString(YAML_STYLE);
}
var AdrRecord = class _AdrRecord {
  slug;
  file;
  frontmatterRaw;
  rest;
  doc;
  fm;
  titles;
  preamble;
  sections;
  constructor(params) {
    this.slug = params.slug;
    this.file = params.file;
    this.frontmatterRaw = params.frontmatterRaw;
    this.rest = params.rest;
    this.doc = params.doc;
    this.fm = params.fm;
    this.titles = params.titles;
    this.preamble = params.preamble;
    this.sections = params.sections;
  }
  /**
   * Parses an ADR Markdown file into frontmatter, `# Title` lines, and `##` sections.
   * Respects fenced code blocks by tracking fence character and opening length (so 4-backtick fences
   * wrapping 3-backtick examples do not corrupt section boundaries).
   */
  static parse(slug, file, text) {
    const { frontmatterRaw, body: rest, doc, data: fm } = parseFrontmatter(text);
    const titles = [];
    const sections = [];
    let preamble = "";
    let fence = null;
    for (const line of rest.split("\n")) {
      const fenceMatch = /^\s*(`{3,}|~{3,})(.*)$/.exec(line);
      if (fenceMatch) {
        const marker = fenceMatch[1];
        const info = fenceMatch[2].trim();
        if (!fence) {
          if (!(marker[0] === "`" && info.includes("`"))) {
            fence = { char: marker[0], len: marker.length };
          }
        } else if (marker[0] === fence.char && marker.length >= fence.len && info === "") {
          fence = null;
        }
      }
      const heading = fence ? null : /^(#{1,2}) (.*)$/.exec(line);
      if (heading?.[1] === "##") {
        sections.push({ name: heading[2].trim(), body: "" });
        continue;
      }
      if (heading?.[1] === "#") titles.push(heading[2].trim());
      const current = sections[sections.length - 1];
      if (current) current.body += line + "\n";
      else preamble += line + "\n";
    }
    return new _AdrRecord({ slug, file, frontmatterRaw, rest, doc, fm, titles, preamble, sections });
  }
  get title() {
    return this.titles[0] ?? this.slug;
  }
  get status() {
    return isRecordStatus(this.fm.status) ? this.fm.status : "unknown";
  }
  get date() {
    return typeof this.fm.date === "string" ? this.fm.date : "";
  }
  /** First sentence of `## Decision`, or of `## Context` for an undecided record. */
  get summary() {
    const s = this.section(this.status === "undecided" ? "Context" : "Decision");
    if (!s) return "";
    const paragraph = sectionContent(s.body).split(/\n\s*\n/)[0] ?? "";
    return summaryLine(paragraph.replace(/\s+/g, " ").trim());
  }
  /** Full `## Decision` (or `## Context` for an undecided record) flattened for hook briefings. */
  get briefingSummary() {
    const s = this.section(this.status === "undecided" ? "Context" : "Decision");
    if (!s) return "";
    return decisionLine(sectionContent(s.body).replace(/\s+/g, " ").trim());
  }
  get tags() {
    return Array.isArray(this.fm.tags) ? this.fm.tags.filter((t) => typeof t === "string") : [];
  }
  get scope() {
    return Array.isArray(this.fm.scope) ? this.fm.scope.filter((g) => typeof g === "string") : [];
  }
  get supersededBy() {
    return typeof this.fm["superseded-by"] === "string" ? this.fm["superseded-by"] : null;
  }
  /** Title and all guidance-stripped section bodies joined for full-text matching. */
  get prose() {
    return [this.title, ...this.sections.map((s) => sectionContent(s.body))].join("\n");
  }
  section(name) {
    return this.sections.find((s) => s.name === name);
  }
  /** Serializes edited frontmatter back while leaving prose untouched. */
  serializeFrontmatter() {
    if (!this.doc) throw new Error(`${this.file} has no frontmatter`);
    return `---
${frontmatterText(this.doc)}---
${this.rest}`;
  }
  /** Serializes a record whose sections were edited. */
  serialize() {
    if (!this.doc) throw new Error(`${this.file} has no frontmatter`);
    const body = this.preamble + this.sections.map((s) => `## ${s.name}
${s.body}`).join("");
    const text = `---
${frontmatterText(this.doc)}---
${body}`;
    return text.trimEnd() + "\n";
  }
};

// src/records/repository.ts
var import_yaml4 = __toESM(require_dist(), 1);
import { existsSync as existsSync5, mkdirSync as mkdirSync2, readdirSync as readdirSync2, readFileSync as readFileSync4, writeFileSync as writeFileSync2 } from "node:fs";
import { dirname as dirname3, join as join7, relative as relative3, resolve as resolvePath } from "node:path";

// src/vocab/stem.ts
var SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
var GENERIC_WORDS = new Set(
  "a an and are as at be by can could do does for from get has have how i if in into is it its my need of on or our should so that the their they this to via want we what when where which why with without you change changes code fix handle make new support thing things use using way work".split(" ")
);
function wordForms(word) {
  const w = word.toLowerCase();
  const forms = [w];
  if (w.length > 3 && w.endsWith("ies")) forms.push(`${w.slice(0, -3)}y`);
  if (w.length > 3 && w.endsWith("es")) forms.push(w.slice(0, -2));
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) forms.push(w.slice(0, -1));
  if (w.length > 4 && w.endsWith("ied")) forms.push(`${w.slice(0, -3)}y`);
  for (const suffix of ["ed", "ing"]) {
    if (w.length <= suffix.length + 2 || !w.endsWith(suffix)) continue;
    const stem = w.slice(0, -suffix.length);
    forms.push(stem, `${stem}e`);
    if (/([b-df-hj-np-tv-z])\1$/.test(stem)) forms.push(stem.slice(0, -1));
  }
  return forms;
}
function tokenizeQuery(text) {
  return text.toLowerCase().split(/\s+/).map((w) => w.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, "")).filter(Boolean);
}
function buildStemSet(text) {
  const stems = /* @__PURE__ */ new Set();
  const rawWords = text.split(/[^A-Za-z0-9]+/).filter(Boolean);
  for (const raw of rawWords) {
    for (const f of wordForms(raw.toLowerCase())) stems.add(f);
    const split = raw.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2");
    if (split !== raw) {
      for (const part of split.split(" ")) {
        if (part) for (const f of wordForms(part.toLowerCase())) stems.add(f);
      }
    }
  }
  return stems;
}
function matchesTerm(lowerText, stems, term) {
  const clean = term.toLowerCase();
  if (!clean) return false;
  if (!clean.includes("-")) {
    return wordForms(clean).some((f) => stems.has(f));
  }
  const parts = clean.split("-").filter(Boolean);
  if (parts.length === 0) return false;
  const head = parts.slice(0, -1).map(escapeRegExp);
  const lastForms = [...new Set(wordForms(parts[parts.length - 1]))].map(escapeRegExp);
  const tail = lastForms.length === 1 ? lastForms[0] : `(?:${lastForms.join("|")})`;
  const pattern = [...head, `${tail}(?:s|es|ed|ing)?`].join("[-\\s]+");
  return new RegExp(`(?<![a-z0-9])${pattern}(?![a-z0-9])`).test(lowerText);
}

// src/vocab/vocabulary.ts
var import_yaml3 = __toESM(require_dist(), 1);
import { existsSync as existsSync4, mkdirSync, readFileSync as readFileSync3, writeFileSync } from "node:fs";
import { dirname as dirname2, join as join5 } from "node:path";
var TAG_KEYS = ["covers", "keywords"];
function parseWords(list2) {
  return [
    ...new Set(
      (list2 ?? "").split(",").map((k) => k.trim().toLowerCase()).filter(Boolean)
    )
  ];
}
function tagUsage(items) {
  const usage = /* @__PURE__ */ new Map();
  for (const r of items) {
    for (const t of r.tags) usage.set(t, (usage.get(t) ?? 0) + 1);
  }
  return usage;
}
function assertSpecific(words) {
  const generic = words.filter((k) => GENERIC_WORDS.has(k));
  if (generic.length > 0) throw new CliError(`"${generic[0]}" is too generic to be a keyword`, 1);
}
function insertTag(doc, map, name, def) {
  const node = doc.createNode({ covers: def.covers, keywords: def.keywords });
  const pair = doc.createPair(name, node);
  const at = map.items.findIndex((p) => String((0, import_yaml3.isScalar)(p.key) ? p.key.value : p.key) > name);
  map.items.splice(at < 0 ? map.items.length : at, 0, pair);
}
var Vocabulary = class _Vocabulary {
  root;
  file;
  doc;
  tags;
  errors;
  constructor(root, file, doc, tags, errors) {
    this.root = root;
    this.file = file;
    this.doc = doc;
    this.tags = tags;
    this.errors = errors;
  }
  /**
   * Loads and validates the tag vocabulary (`tags.yaml` / `tags.yml`).
   * Collects schema problems rather than throwing so `lint` can report all of them.
   */
  static load(root) {
    const file = tagsFile(root);
    const path = join5(root, file);
    if (!existsSync4(path)) {
      return new _Vocabulary(root, file, null, /* @__PURE__ */ new Map(), [`${file} is missing`]);
    }
    const { doc, data: raw } = parseYaml(readFileSync3(path, "utf8"));
    if (doc.errors.length > 0) {
      return new _Vocabulary(
        root,
        file,
        doc,
        /* @__PURE__ */ new Map(),
        doc.errors.map((e) => `${file}: ${e.message.split("\n")[0]}`)
      );
    }
    const tags = /* @__PURE__ */ new Map();
    const errors = [];
    if (raw === null || raw === void 0) return new _Vocabulary(root, file, doc, tags, errors);
    if (typeof raw !== "object" || Array.isArray(raw)) {
      return new _Vocabulary(root, file, doc, tags, [`${file} must map each tag to { covers, keywords }`]);
    }
    for (const [name, def] of Object.entries(raw)) {
      const e = (m) => {
        errors.push(`tag ${name}: ${m}`);
      };
      if (!SLUG_RE.test(name)) e("name must be lowercase words joined by -");
      if (!def || typeof def !== "object" || Array.isArray(def)) {
        e("must be a map with covers and keywords");
        continue;
      }
      const obj = def;
      for (const key of Object.keys(obj)) {
        if (!TAG_KEYS.includes(key)) e(`unknown key "${key}"`);
      }
      const covers = typeof obj.covers === "string" ? obj.covers.trim() : "";
      if (!covers) e("covers must say what the tag covers");
      const keywords = Array.isArray(obj.keywords) ? obj.keywords : [];
      if (keywords.length === 0 || !keywords.every((k) => typeof k === "string" && k.trim() !== "")) {
        e("keywords must be a non-empty list of words");
      }
      const words = keywords.filter((k) => typeof k === "string");
      const notLower = words.filter((k) => k !== k.toLowerCase());
      if (notLower.length > 0) e(`keywords must be lowercase: ${notLower.join(", ")}`);
      const dupes = words.filter((k, i) => words.indexOf(k) !== i);
      if (dupes.length > 0) e(`duplicate keywords: ${[...new Set(dupes)].join(", ")}`);
      const generic = words.filter((k) => GENERIC_WORDS.has(k));
      if (generic.length > 0) e(`too generic to be keywords: ${generic.join(", ")}`);
      tags.set(name, { name, covers, keywords: words });
    }
    return new _Vocabulary(root, file, doc, tags, errors);
  }
  has(tag) {
    return this.tags.has(tag);
  }
  /** Tags whose name or keywords match `word` or one of its stemmed base forms. */
  tagsForWord(word) {
    const forms = wordForms(word);
    return [...this.tags.values()].filter((t) => {
      const nameForms = wordForms(t.name);
      return forms.some(
        (f) => nameForms.includes(f) || t.keywords.some((k) => wordForms(k).includes(f))
      );
    }).map((t) => t.name);
  }
  /** Search terms that find no tag and are not generic words: candidates for future keyword additions. */
  nonKeywords(text) {
    const words = tokenizeQuery(text).filter((w) => !GENERIC_WORDS.has(w) && this.tagsForWord(w).length === 0);
    return [...new Set(words)];
  }
  unknownTagMessage(tag) {
    if (this.tags.size === 0) {
      return `unknown tag "${tag}"; the vocabulary has no tags yet: add one with chochin tags add <name> --covers "<text>" --keywords a,b`;
    }
    const candidates = this.tagsForWord(tag);
    const hint = candidates.length > 0 ? `; it is a keyword of: ${candidates.join(", ")}` : "; run chochin tags";
    return `unknown tag "${tag}"${hint}`;
  }
  assertKnown(tags) {
    const unknown = tags.filter((t) => !this.tags.has(t));
    if (unknown.length > 0) {
      throw new CliError(unknown.map((t) => this.unknownTagMessage(t)).join("\n"), 1);
    }
  }
  /**
   * Ranks tags by how many of their words (name + keywords) match the item's prose
   * using the same whole-word stemming as `search`. Ties favor rarer tags.
   */
  suggest(item, items, limit = 5) {
    const raw = item.prose;
    const lower = raw.toLowerCase();
    const stems = buildStemSet(raw);
    const usage = tagUsage(items);
    return [...this.tags.values()].map((t) => {
      const nameCoveredByKeyword = t.keywords.some((k) => {
        const kf = wordForms(k);
        return wordForms(t.name).some((nf) => kf.includes(nf));
      });
      const candidates = nameCoveredByKeyword ? t.keywords : [t.name, ...t.keywords];
      return {
        tag: t.name,
        matched: candidates.filter((w, i, all) => all.indexOf(w) === i && matchesTerm(lower, stems, w))
      };
    }).filter((s) => s.matched.length > 0).sort((a, b) => b.matched.length - a.matched.length || (usage.get(a.tag) ?? 0) - (usage.get(b.tag) ?? 0)).slice(0, limit);
  }
  /** Formats tag suggestions with their matched words and `covers` descriptions. */
  formatSuggestions(suggestions) {
    if (suggestions.length === 0) return ["No tag matches; add one with chochin tags add."];
    return suggestions.flatMap((s) => [
      `${s.tag}  ${s.matched.length}  ${s.matched.join(", ")}`,
      `    covers: ${this.tags.get(s.tag)?.covers ?? ""}`
    ]);
  }
  /** The vocabulary's YAML to change: a missing file starts empty (saving creates it); one that doesn't parse errors. */
  requireDoc() {
    if (!this.doc && !existsSync4(join5(this.root, this.file))) this.doc = new import_yaml3.Document({});
    if (!this.doc || this.doc.errors.length > 0) {
      throw new CliError(`${this.file} doesn't parse; fix it first`, 1);
    }
    const doc = this.doc;
    if (doc.contents === null) doc.contents = doc.createNode({});
    if (!(0, import_yaml3.isMap)(doc.contents)) throw new CliError(`${this.file} must be a map of tags`, 1);
    return { doc, map: doc.contents };
  }
  /** Writes every tag's keywords one per line, sorted, so parallel branches merge cleanly. */
  save(doc) {
    if ((0, import_yaml3.isMap)(doc.contents)) {
      for (const pair of doc.contents.items) {
        const seq = (0, import_yaml3.isMap)(pair.value) ? pair.value.get("keywords", true) : null;
        if (!(0, import_yaml3.isSeq)(seq)) continue;
        seq.flow = false;
        const key = (item) => String((0, import_yaml3.isScalar)(item) ? item.value : item);
        seq.items.sort((a, b) => key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0);
      }
    }
    const dest = join5(this.root, tagsFile(this.root));
    mkdirSync(dirname2(dest), { recursive: true });
    writeFileSync(dest, doc.toString(YAML_STYLE));
  }
  overlaps(name, words) {
    const notes = [];
    for (const w of [name, ...words]) {
      const others = this.tagsForWord(w).filter((t) => t !== name);
      if (others.length > 0) notes.push(`"${w}" is also on: ${others.join(", ")}`);
    }
    return notes;
  }
  /** Adds a tag to the vocabulary. Returns notes about keywords already present on other tags. */
  add(name, opts) {
    if (!SLUG_RE.test(name)) throw new CliError(`"${name}" is not a valid tag (lowercase words joined by -)`, 1);
    const covers = (opts.covers ?? "").trim();
    const keywords = parseWords(opts.keywords);
    if (!covers) throw new CliError("tags add needs --covers", 2);
    if (keywords.length === 0) throw new CliError("tags add needs --keywords", 2);
    assertSpecific(keywords);
    if (this.tags.has(name)) throw new CliError(`tag ${name} already exists; use tags edit`, 1);
    const { doc, map } = this.requireDoc();
    const tag = { name, covers, keywords };
    insertTag(doc, map, name, tag);
    this.save(doc);
    const notes = this.overlaps(name, keywords);
    this.tags.set(name, tag);
    return notes;
  }
  /** Edits an existing tag's `covers` or keywords. Returns notes about skipped words and overlapping keywords. */
  edit(name, opts) {
    const requested = parseWords(opts.add);
    const remove = parseWords(opts.remove);
    const covers = opts.covers?.trim();
    if (covers === void 0 && requested.length === 0 && remove.length === 0) {
      throw new CliError("tags edit needs --covers, --add or --remove", 2);
    }
    if (covers === "") throw new CliError("--covers can't be empty", 2);
    assertSpecific(requested);
    const tag = this.tags.get(name);
    if (!tag) throw new CliError(this.unknownTagMessage(name), 1);
    const missing = remove.filter((k) => !tag.keywords.includes(k));
    if (missing.length > 0) throw new CliError(`tag ${name} has no keyword(s): ${missing.join(", ")}`, 1);
    const known = requested.filter((k) => this.tagsForWord(k).includes(name));
    const add = requested.filter((k) => !known.includes(k));
    const next = [...tag.keywords.filter((k) => !remove.includes(k)), ...add];
    if (next.length === 0) throw new CliError(`tag ${name} would have no keywords left`, 1);
    const { doc, map } = this.requireDoc();
    const def = map.get(name, true);
    if (!(0, import_yaml3.isMap)(def)) throw new CliError(`tag ${name} isn't a map in ${this.file}`, 1);
    if (covers !== void 0) {
      const node = def.get("covers", true);
      if ((0, import_yaml3.isScalar)(node)) node.value = covers;
      else def.set("covers", covers);
    }
    const seq = def.get("keywords", true);
    if ((0, import_yaml3.isSeq)(seq)) {
      seq.items = seq.items.filter((item) => !((0, import_yaml3.isScalar)(item) && remove.includes(String(item.value))));
      for (const k of add) seq.add(k);
    } else {
      def.set("keywords", doc.createNode(next));
    }
    this.save(doc);
    const notes = [...known.map((k) => `"${k}" already finds ${name}; not added`), ...this.overlaps(name, add)];
    this.tags.set(name, { name, covers: covers ?? tag.covers, keywords: next });
    return notes;
  }
  /** Verifies the vocabulary file parsed cleanly and is writable before cross-aggregate edits. */
  assertWritable() {
    this.requireDoc();
  }
  /** Validates and computes folded keywords for merging `from` into `into` without mutating state. */
  planMerge(from, into) {
    if (from === into) throw new CliError("a tag can't be merged into itself", 2);
    if (!SLUG_RE.test(into)) throw new CliError(`"${into}" is not a valid tag (lowercase words joined by -)`, 1);
    const source = this.tags.get(from);
    if (!source) throw new CliError(this.unknownTagMessage(from), 1);
    const target = this.tags.get(into);
    const folded = [
      ...target?.keywords ?? [],
      ...source.keywords,
      ...GENERIC_WORDS.has(from) ? [] : [from]
    ].filter((k, i, all) => k !== into && all.indexOf(k) === i);
    if (folded.length === 0) {
      throw new CliError(
        `merging "${from}" into "${into}" would leave "${into}" with no keywords; add another keyword to "${from}" first`,
        1
      );
    }
    return { source, target, folded };
  }
  /** Folds `from`'s keywords and name into `into` in `tags.yaml` (renaming when `into` is new). */
  mergeEntry(from, into) {
    const { source, target, folded } = this.planMerge(from, into);
    const { doc, map } = this.requireDoc();
    const merged = { name: into, covers: target?.covers ?? source.covers, keywords: folded };
    map.delete(from);
    if (target) map.delete(into);
    insertTag(doc, map, into, merged);
    this.save(doc);
    this.tags.delete(from);
    this.tags.set(into, merged);
    return { renamed: !target };
  }
  /** Deletes `name` from `tags.yaml` (callers must verify no record still references it). */
  removeEntry(name) {
    if (!this.tags.has(name)) throw new CliError(this.unknownTagMessage(name), 1);
    const { doc, map } = this.requireDoc();
    map.delete(name);
    this.save(doc);
    this.tags.delete(name);
  }
};

// src/records/validate.ts
var import_picomatch2 = __toESM(require_picomatch2(), 1);
import { join as join6 } from "node:path";
var EXEMPLAR_KEYS = ["path", "symbol"];
var MAX_EXEMPLARS = 3;
var MAX_TAGS = 3;
function hasWholeWord(text, symbol) {
  return new RegExp(`(?<![A-Za-z0-9_])${escapeRegExp(symbol)}(?![A-Za-z0-9_])`).test(text);
}
function scopeErrors(files, globs) {
  const errors = [];
  for (const glob of globs) {
    if (glob.trim() === "") {
      errors.push("scope glob cannot be empty");
      continue;
    }
    let isMatch;
    try {
      isMatch = (0, import_picomatch2.default)(glob, { dot: true });
    } catch {
      errors.push(`invalid scope glob: ${glob}`);
      continue;
    }
    if (!files.some((f) => isMatch(f))) {
      errors.push(`scope glob matches no file: ${glob}`);
    }
  }
  return errors;
}
function exemplarErrors(root, files, exemplars) {
  const errors = [];
  if (exemplars.length > MAX_EXEMPLARS) errors.push(`at most ${MAX_EXEMPLARS} exemplars, found ${exemplars.length}`);
  const fileSet = new Set(files);
  exemplars.forEach((item, i) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      errors.push(`exemplars[${i}] needs a path`);
      return;
    }
    const ex = item;
    if (typeof ex.path !== "string") {
      errors.push(`exemplars[${i}] needs a path`);
      return;
    }
    for (const key of Object.keys(ex)) {
      if (!EXEMPLAR_KEYS.includes(key)) errors.push(`exemplars[${i}]: unknown key "${key}"`);
    }
    if (!fileSet.has(ex.path)) {
      errors.push(`exemplar path doesn't exist: ${ex.path}`);
      return;
    }
    if (ex.symbol === void 0) return;
    if (typeof ex.symbol !== "string" || ex.symbol === "") {
      errors.push(`exemplars[${i}].symbol must be a non-empty string`);
      return;
    }
    const text = readTextFile(join6(root, ex.path));
    if (text === null || !hasWholeWord(text, ex.symbol)) {
      errors.push(`exemplar symbol ${ex.symbol} not found in ${ex.path}`);
    }
  });
  return errors;
}

// src/records/repository.ts
function isoDate(d) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function titleFromSlug(slug) {
  const words = slug.replace(/-/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}
var GUIDANCE = {
  accepted: {
    Context: "The forces at play: what problem made a decision necessary.",
    Decision: "One or two sentences, stated so they can be applied. The first sentence is the summary line.",
    Why: "The reasons. Each rejected alternative gets one line.",
    Consequences: "What becomes easier, what becomes harder, what follows from this.",
    Reuse: "What a fresh session would otherwise build from scratch, and what to use instead."
  },
  undecided: {
    Context: "The open problem, in one or two sentences. The first sentence is the summary line.",
    Options: "Each option with its cost, one short paragraph or a few bullets each.",
    "Current state": "Which option the code follows today, as one bullet per option, each naming the files that follow it."
  }
};
var guidance = (text) => `
<!-- ${text} -->

`;
var templateBody = (sections) => Object.entries(sections).map(([name, text]) => `## ${name}
${guidance(text)}`).join("");
function template(slug, { status: recStatus, today }) {
  const fm = [
    `status: ${recStatus}`,
    `date: ${isoDate(today)}`,
    "tags: []",
    "scope: []",
    "exemplars: []"
  ];
  if (recStatus === "accepted") fm.push("supersedes: []", "superseded-by: null");
  const body = templateBody(GUIDANCE[recStatus]).trimEnd() + "\n";
  return `---
${fm.join("\n")}
---

# ${titleFromSlug(slug)}

${body}`;
}
function setValue(doc, key, value) {
  const node = doc.get(key, true);
  if ((0, import_yaml4.isScalar)(node)) node.value = value;
  else doc.set(key, value);
}
function setList(doc, key, values, flow) {
  const fresh = doc.createNode(values);
  if ((0, import_yaml4.isSeq)(fresh)) {
    fresh.flow = flow;
    for (const item of fresh.items) if ((0, import_yaml4.isMap)(item)) item.flow = true;
  }
  const existing = doc.get(key, true);
  if ((0, import_yaml4.isSeq)(existing) && (0, import_yaml4.isSeq)(fresh)) {
    existing.items = fresh.items;
    existing.flow = flow;
  } else {
    doc.set(key, fresh);
  }
}
function parseExemplar(root, cwd, spec) {
  const hash = spec.indexOf("#");
  const rawPath = hash < 0 ? spec : spec.slice(0, hash);
  const symbol = hash < 0 ? void 0 : spec.slice(hash + 1);
  const abs = resolvePath(cwd, rawPath);
  const resolved = resolveRealPath(abs) ?? abs;
  const rel = relative3(root, resolved);
  if (rel === "" || !isWithinRoot(rel)) throw new CliError(`${rawPath} is outside the repo`, 2);
  const path = toPosix(rel);
  return symbol === void 0 ? { path } : { path, symbol };
}
var RecordRepository = class {
  root;
  constructor(root) {
    this.root = root;
  }
  recordFiles() {
    const dir = join7(this.root, recordDir(this.root));
    if (!existsSync5(dir)) return [];
    return readdirSync2(dir).filter((name) => name.endsWith(".md") && name !== "README.md").sort();
  }
  loadAll() {
    const dir = recordDir(this.root);
    return this.recordFiles().map((name) => {
      const file = `${dir}/${name}`;
      return AdrRecord.parse(name.slice(0, -3), file, readFileSync4(join7(this.root, file), "utf8"));
    });
  }
  find(slug) {
    const name = `${slug}.md`;
    if (!this.recordFiles().includes(name)) return void 0;
    const file = `${recordDir(this.root)}/${name}`;
    return AdrRecord.parse(slug, file, readFileSync4(join7(this.root, file), "utf8"));
  }
  /** Writes a record's edited frontmatter back while leaving prose untouched. */
  writeFrontmatter(record) {
    writeFileSync2(join7(this.root, record.file), record.serializeFrontmatter());
  }
  /** Writes a record whose sections were edited. */
  write(record) {
    writeFileSync2(join7(this.root, record.file), record.serialize());
  }
  assertSupersedable(slug) {
    const record = this.find(slug);
    if (!record) throw new CliError(`no record named ${slug}`, 1);
    if (record.status !== "accepted") {
      throw new CliError(`${slug} is ${record.status}; only an accepted record can be superseded`, 1);
    }
    return record;
  }
  requireRecord(slug, preloaded) {
    const record = preloaded ?? this.find(slug);
    if (!record) throw new CliError(`no record named ${slug}`, 1);
    if (!record.doc || record.doc.errors.length > 0) {
      throw new CliError(`fix the frontmatter of ${record.file} first`, 1);
    }
    return { record, doc: record.doc };
  }
  create(slug, opts = {}) {
    const recordStatus = opts.status ?? "accepted";
    if (recordStatus !== "accepted" && recordStatus !== "undecided") {
      throw new CliError("--status for a new record is accepted or undecided", 2);
    }
    if (opts.supersedes && recordStatus !== "accepted") {
      throw new CliError("only an accepted record can supersede another", 2);
    }
    if (!SLUG_RE.test(slug)) throw new CliError(`"${slug}" is not a valid slug (lowercase words joined by -)`, 1);
    const file = `${recordDir(this.root)}/${slug}.md`;
    if (existsSync5(join7(this.root, file))) throw new CliError(`${file} already exists`, 1);
    if (opts.supersedes) this.assertSupersedable(opts.supersedes);
    mkdirSync2(dirname3(join7(this.root, file)), { recursive: true });
    writeFileSync2(join7(this.root, file), template(slug, { status: recordStatus, today: opts.today ?? /* @__PURE__ */ new Date() }));
    if (opts.supersedes) this.supersede(opts.supersedes, slug);
    return file;
  }
  /**
   * Sets tags, scope, and exemplars on a record. Returns `{ fields, warnings }`.
   * Unknown tags and invalid pointers still fail hard; a valid tag whose keywords don't appear in the prose
   * emits a warning instead of blocking `set --tags`.
   */
  setFields(cwd, slug, opts) {
    const { exemplar, scope } = opts;
    const clearExemplars = opts.noExemplars === true;
    if (opts.tags === void 0 && scope === void 0 && exemplar === void 0 && !clearExemplars) {
      throw new CliError("set needs --tags, --scope, --exemplar or --no-exemplars", 2);
    }
    if (exemplar !== void 0 && clearExemplars) throw new CliError("--exemplar and --no-exemplars conflict", 2);
    const { record, doc } = this.requireRecord(slug, opts.record);
    let files;
    const repoFiles = () => files ??= listFiles(this.root);
    const errors = [];
    const warnings = [];
    const fields = [];
    if (opts.tags !== void 0) {
      const tags = [
        ...new Set(
          opts.tags.split(",").map((t) => t.trim()).filter(Boolean)
        )
      ];
      if (tags.length > MAX_TAGS) errors.push(`takes at most ${MAX_TAGS} tags, got ${tags.length}`);
      const vocab = opts.vocab ?? Vocabulary.load(this.root);
      try {
        vocab.assertKnown(tags);
        const matched = new Set(vocab.suggest(record, [], Infinity).map((s) => s.tag));
        for (const t of tags.filter((tag) => !matched.has(tag))) {
          warnings.push(
            `tag "${t}": none of its words appear in the record; if it fits, consider adding a word the record uses: chochin tags edit ${t} --add <word>`
          );
        }
      } catch (e) {
        if (!(e instanceof CliError)) throw e;
        errors.push(e.message);
      }
      fields.push("tags");
      setList(doc, "tags", tags, true);
    }
    if (scope !== void 0) {
      errors.push(...scopeErrors(repoFiles(), scope));
      fields.push("scope");
      setList(doc, "scope", scope, false);
    }
    if (exemplar !== void 0 || clearExemplars) {
      const exemplars = (exemplar ?? []).map((spec) => parseExemplar(this.root, cwd, spec));
      errors.push(...exemplarErrors(this.root, exemplars.length > 0 ? repoFiles() : [], exemplars));
      fields.push("exemplars");
      setList(doc, "exemplars", exemplars, clearExemplars);
    }
    if (errors.length > 0) throw new CliError(errors.join("\n"), 1);
    this.writeFrontmatter(record);
    return { fields, warnings };
  }
  supersede(oldSlug, newSlug) {
    if (oldSlug === newSlug) throw new CliError("a record can't supersede itself", 2);
    const older = this.assertSupersedable(oldSlug);
    const newer = this.find(newSlug);
    if (!newer) throw new CliError(`no record named ${newSlug}`, 1);
    if (newer.status !== "accepted") {
      throw new CliError(`${newSlug} is ${newer.status}; the superseding record must be accepted`, 1);
    }
    if (!older.doc || older.doc.errors.length > 0 || !newer.doc || newer.doc.errors.length > 0) {
      throw new CliError("both records need valid frontmatter; run chochin lint", 1);
    }
    setValue(older.doc, "status", "superseded");
    setValue(older.doc, "superseded-by", newSlug);
    const list2 = newer.doc.get("supersedes", true);
    if ((0, import_yaml4.isSeq)(list2)) {
      if (!list2.items.some((item) => (0, import_yaml4.isScalar)(item) && item.value === oldSlug)) list2.add(oldSlug);
    } else {
      newer.doc.set("supersedes", newer.doc.createNode([oldSlug], { flow: true }));
    }
    this.writeFrontmatter(older);
    this.writeFrontmatter(newer);
  }
  resolve(slug, opts = {}) {
    const { record, doc } = this.requireRecord(slug);
    if (record.status !== "undecided") throw new CliError(`${slug} is ${record.status}, not undecided`, 1);
    setValue(doc, "status", "accepted");
    setValue(doc, "date", isoDate(opts.today ?? /* @__PURE__ */ new Date()));
    if (!doc.has("supersedes")) doc.set("supersedes", doc.createNode([], { flow: true }));
    if (!doc.has("superseded-by")) doc.set("superseded-by", null);
    const context = record.section("Context");
    const options = record.section("Options");
    const interim = record.section("Current state");
    const others = record.sections.filter((s) => !["Context", "Options", "Current state"].includes(s.name));
    const { Context, ...rest } = GUIDANCE.accepted;
    const considered = [
      options ? options.body.trim() : "",
      interim ? `### Interim state before the decision

${interim.body.trim()}` : ""
    ].filter(Boolean);
    record.sections = [
      { name: "Context", body: context ? context.body : guidance(Context) },
      ...Object.entries(rest).map(([name, text]) => ({ name, body: guidance(text) })),
      ...considered.length > 0 ? [{ name: "Options considered", body: `
${considered.join("\n\n")}

` }] : [],
      ...others
    ];
    this.write(record);
  }
  deprecate(slug, opts = {}) {
    const reason = opts.reason?.trim();
    if (!reason) throw new CliError("deprecate needs --reason", 2);
    const { record, doc } = this.requireRecord(slug);
    const current = record.status;
    if (current !== "accepted" && current !== "undecided") {
      throw new CliError(`${slug} is ${current}; only an accepted or undecided record can be deprecated`, 1);
    }
    setValue(doc, "status", "deprecated");
    const last = record.sections[record.sections.length - 1];
    if (last) last.body = last.body.trimEnd() + "\n\n";
    record.sections.push({ name: "Deprecated", body: `
${isoDate(opts.today ?? /* @__PURE__ */ new Date())}: ${reason}
` });
    this.write(record);
  }
  /** Retags every record from `from` to `into` and folds `from`'s keywords + name into `into`. */
  mergeTag(from, into) {
    if (from === into) throw new CliError("a tag can't be merged into itself", 2);
    if (!SLUG_RE.test(into)) throw new CliError(`"${into}" is not a valid tag (lowercase words joined by -)`, 1);
    const vocab = Vocabulary.load(this.root);
    vocab.planMerge(from, into);
    const records = this.loadAll().filter((r) => r.tags.includes(from));
    const broken = records.filter((r) => !r.doc || r.doc.errors.length > 0);
    if (broken.length > 0) {
      throw new CliError(`fix the frontmatter of ${broken.map((r) => r.file).join(", ")} first`, 1);
    }
    vocab.assertWritable();
    for (const r of records) {
      if (!r.doc) continue;
      const seq = r.doc.get("tags", true);
      if (!(0, import_yaml4.isSeq)(seq)) continue;
      let hasInto = seq.items.some((item) => (0, import_yaml4.isScalar)(item) && item.value === into);
      seq.items = seq.items.flatMap((item) => {
        if (!((0, import_yaml4.isScalar)(item) && item.value === from)) return [item];
        if (hasInto) return [];
        hasInto = true;
        item.value = into;
        return [item];
      });
      this.writeFrontmatter(r);
    }
    const { renamed } = vocab.mergeEntry(from, into);
    return { retagged: records.length, renamed };
  }
  /** Removes a tag from the vocabulary once no record references it. */
  removeTag(name) {
    const vocab = Vocabulary.load(this.root);
    if (!vocab.has(name)) throw new CliError(vocab.unknownTagMessage(name), 1);
    const users = this.loadAll().filter((r) => r.tags.includes(name));
    if (users.length > 0) {
      throw new CliError(`tag ${name} is used by ${users.map((r) => r.slug).join(", ")}; use tags merge instead`, 1);
    }
    vocab.removeEntry(name);
  }
};

// src/records/search.ts
var DEFAULT_STATUSES = ["accepted", "undecided"];
var STALE_STATUSES = ["superseded", "deprecated"];
var PRIMARY_SECTIONS = ["Decision", "Context", "Reuse"];
function queryTerms(text) {
  return [...new Set(tokenizeQuery(text).filter((w) => !GENERIC_WORDS.has(w)))];
}
function parseStatusFilter(value) {
  if (value === void 0) return DEFAULT_STATUSES;
  if (value === "all") return STATUSES;
  const list2 = value.split(",").map((s) => s.trim()).filter(Boolean);
  const valid = list2.filter(isRecordStatus);
  if (valid.length !== list2.length || list2.length === 0) {
    throw new CliError(`--status must be "all" or a comma list of: ${STATUSES.join(", ")}`, 2);
  }
  return valid;
}
function filterRecords(records, filter) {
  const statuses = parseStatusFilter(filter.status);
  const tags = filter.tags ?? [];
  return records.filter((r) => {
    if (!statuses.includes(r.status)) return false;
    if (tags.length === 0) return true;
    return tags.some((t) => r.tags.includes(t));
  });
}
function newestFirst(a, b) {
  return b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug);
}
function list(records, filter) {
  return filterRecords(records, filter).sort(newestFirst);
}
var FULL_POINTS = 6;
var rounded = (n) => Math.round(n * 1e9) / 1e9;
function search(records, text, filter, vocab) {
  const terms = queryTerms(text);
  if (terms.length === 0) return [];
  const searched = filterRecords(records, filter);
  const tagsFor = new Map(terms.map((t) => [t, vocab.tagsForWord(t)]));
  const hits = [];
  for (const r of searched) {
    const headRaw = `${r.slug} ${r.title}`;
    const headLower = headRaw.toLowerCase();
    const headStems = buildStemSet(headRaw);
    const primaryRaw = PRIMARY_SECTIONS.map((n) => sectionContent(r.section(n)?.body ?? "")).join("\n");
    const primaryLower = primaryRaw.toLowerCase();
    const primaryStems = buildStemSet(primaryRaw);
    const restRaw = r.sections.filter((s) => !PRIMARY_SECTIONS.includes(s.name)).map((s) => sectionContent(s.body)).join("\n");
    const restLower = restRaw.toLowerCase();
    const restStems = buildStemSet(restRaw);
    const viaTags = [];
    const points = terms.map((term) => {
      let p = 0;
      if (matchesTerm(headLower, headStems, term)) p += 3;
      if (matchesTerm(restLower, restStems, term)) p += 1;
      if (matchesTerm(primaryLower, primaryStems, term)) {
        p += 2;
      } else {
        const via = (tagsFor.get(term) ?? []).filter((t) => r.tags.includes(t));
        if (via.length > 0) {
          p += 2;
          for (const t of via) if (!viaTags.includes(t)) viaTags.push(t);
        }
      }
      return p;
    });
    if (points.some((p) => p > 0)) hits.push({ record: r, points, viaTags });
  }
  const weights = terms.map((_, i) => {
    const df = hits.filter((h) => h.points[i] > 0).length;
    return Math.log(1 + searched.length / (df || 1));
  });
  const ceiling = weights.reduce((sum, w) => sum + FULL_POINTS * w, 0);
  return hits.map(({ record, points, viaTags }) => {
    const score = rounded(points.reduce((sum, p, i) => sum + p * weights[i], 0));
    return { record, score, share: ceiling > 0 ? score / ceiling : 0, viaTags };
  }).sort((a, b) => b.score - a.score || newestFirst(a.record, b.record));
}

// src/records/match.ts
var MAX_REASON_FILES = 2;
function scopeReason(glob, matched, nameFiles) {
  if (!nameFiles || matched.length === 0) return `scope ${glob}`;
  const named = matched.slice(0, MAX_REASON_FILES).join(", ");
  const more = matched.length > MAX_REASON_FILES ? ` and ${matched.length - MAX_REASON_FILES} more` : "";
  return `scope ${glob} matches ${named}${more}`;
}
function expandPaths(rels, files) {
  const out = /* @__PURE__ */ new Set();
  for (const rel of rels) {
    const under = files.filter((f) => rel === "" || f.startsWith(`${rel}/`));
    if (under.length > 0) under.forEach((f) => out.add(f));
    else out.add(rel);
  }
  return [...out];
}
function applicableTo(root, records, paths, opts = {}) {
  const bySlug = new Map(records.map((r) => [r.slug, r]));
  const hits = /* @__PURE__ */ new Map();
  const add = (record, reason) => {
    const entry = hits.get(record.slug) ?? { record, reasons: [] };
    if (!entry.reasons.includes(reason)) entry.reasons.push(reason);
    hits.set(record.slug, entry);
  };
  for (const r of records) {
    if (!DEFAULT_STATUSES.includes(r.status)) continue;
    for (const glob of r.scope) {
      if (glob.trim() === "") continue;
      try {
        const isMatch = (0, import_picomatch3.default)(glob, { dot: true });
        const matched = paths.filter((p) => isMatch(p));
        if (matched.length > 0) add(r, scopeReason(glob, matched, opts.nameFiles === true));
      } catch {
      }
    }
  }
  const stale = [];
  const existing = paths.filter((p) => existsSync6(join8(root, p)));
  const markersOf = /* @__PURE__ */ new Map();
  for (const marker of scanMarkers(root, existing)) {
    const record = bySlug.get(marker.slug);
    if (!record) continue;
    if (STALE_STATUSES.includes(record.status)) stale.push({ marker, record });
    else if (DEFAULT_STATUSES.includes(record.status)) {
      const entry = markersOf.get(record.slug) ?? { record, places: /* @__PURE__ */ new Set() };
      entry.places.add(`${marker.file}:${marker.line}`);
      markersOf.set(record.slug, entry);
    }
  }
  for (const { record, places } of markersOf.values()) {
    for (const place of [...places].slice(0, MAX_REASON_FILES)) add(record, `marker ${place}`);
    const more = places.size - MAX_REASON_FILES;
    if (more > 0) add(record, `and ${more} more marker${more === 1 ? "" : "s"}`);
  }
  const applicable = [...hits.values()].sort((a, b) => newestFirst(a.record, b.record));
  return { applicable, stale };
}
function applicableToDiff(root, records, ref) {
  return applicableTo(root, records, changedFiles(root, ref));
}
function changedRecords(root, records, ref) {
  const base = mergeBase(root, ref);
  const atBase = new Set(filesAt(root, base, recordDir(root)));
  const changed = new Set(changedFiles(root, ref));
  const out = [];
  for (const record of records.filter((r) => changed.has(r.file))) {
    if (!atBase.has(record.file)) {
      out.push({ record, change: "added" });
      continue;
    }
    const before = AdrRecord.parse(record.slug, record.file, showAt(root, base, record.file)).status;
    const after = record.status;
    let change = "edited";
    if (before !== after && (after === "superseded" || after === "deprecated")) change = after;
    else if (before === "undecided" && after === "accepted") change = "resolved";
    out.push({ record, change });
  }
  return out;
}
function refs(root, slug) {
  if (!new RecordRepository(root).find(slug)) throw new CliError(`no record named ${slug}`, 1);
  return scanAllMarkers(root).filter((m) => m.slug === slug);
}

// src/hooks/briefing.ts
var Budget = class {
  /** The whole budget this output started with. */
  total;
  remaining;
  constructor(total) {
    this.total = total;
    this.remaining = total;
  }
  /** Charges `text` plus the line that joins it to the rest of the output. */
  spend(text) {
    if (text) this.remaining -= text.length + 1;
  }
};
function supersededBy(item, keys) {
  return item.keys.some((k) => keys.has(k)) || typeof item.data.record === "string" && keys.has(item.data.record);
}
function enqueue(state, items, silentShownKeys = []) {
  const shown = new Set(state.shown);
  for (const key of silentShownKeys) shown.add(key);
  state.shown = [...shown];
  if (silentShownKeys.length > 0 && state.pending.some((p) => supersededBy(p, shown))) {
    state.pending = state.pending.filter((p) => !supersededBy(p, shown));
  }
  const queuedKeys = /* @__PURE__ */ new Set();
  for (const existing of state.pending) {
    for (const key of existing.keys) queuedKeys.add(key);
  }
  const addedKeys = /* @__PURE__ */ new Set();
  for (const item of items) {
    if (supersededBy(item, shown) || supersededBy(item, queuedKeys)) continue;
    state.pending.push(item);
    for (const k of item.keys) {
      queuedKeys.add(k);
      addedKeys.add(k);
    }
  }
  if (addedKeys.size > 0 && state.pending.some((p) => typeof p.data.record === "string" && addedKeys.has(p.data.record))) {
    state.pending = state.pending.filter((p) => !(typeof p.data.record === "string" && addedKeys.has(p.data.record)));
  }
}
function unseen(items, shown) {
  const taken = /* @__PURE__ */ new Set();
  const out = [];
  for (const item of items) {
    if (supersededBy(item, shown) || supersededBy(item, taken)) continue;
    for (const k of item.keys) taken.add(k);
    out.push(item);
  }
  return out;
}
function renderBriefing(items, sources, ctx, opts) {
  if (items.length === 0) return null;
  const told = new Set(opts?.shown ?? []);
  const sections = [];
  for (const source of sources) {
    const mine = items.filter((i) => i.sourceId === source.id);
    if (mine.length === 0) continue;
    const rendered = source.render(mine, ctx, { ...opts, shown: told });
    if (!rendered) continue;
    sections.push(rendered);
    for (const item of mine) item.marks?.forEach((k) => told.add(k));
  }
  return sections.length > 0 ? sections.join("\n") : null;
}
function fitItems(items, sources, render, limit, whole) {
  const taken = [];
  let text = null;
  let i = 0;
  for (; i < items.length; i++) {
    let item = items[i];
    const alone = render([item]);
    if (alone !== null && alone.length > whole) {
      item = sources.find((s) => s.id === item.sourceId)?.compact?.(item) ?? item;
    }
    const next = render([...taken, item]);
    if (next !== null && next.length > limit && (taken.length > 0 || limit < whole)) break;
    taken.push(item);
    if (next !== null) text = next;
  }
  return { items: taken, rest: items.slice(i), text };
}
function settle(state, rendered, rest = []) {
  const shown = new Set(state.shown);
  let added = false;
  for (const item of rendered) {
    for (const k of [...item.keys, ...item.marks ?? []]) {
      if (shown.has(k)) continue;
      shown.add(k);
      added = true;
    }
  }
  if (added) state.shown = [...shown];
  if (state.pending.some((p) => supersededBy(p, shown))) {
    state.pending = state.pending.filter((p) => !supersededBy(p, shown));
  }
  enqueue(state, rest);
}
function deliver(state, items, sources, render, budget, reserve = 0) {
  const candidates = unseen(items, new Set(state.shown));
  if (candidates.length === 0) return null;
  const fitted = fitItems(candidates, sources, render, budget.remaining - reserve, budget.total);
  settle(state, fitted.items, fitted.rest);
  budget.spend(fitted.text);
  return fitted.text;
}
function flush(state, sources, ctx, budget = new Budget(ctx.budget), reserve = 0) {
  if (state.pending.length === 0) return null;
  const shown = new Set(state.shown);
  const queue = unseen(state.pending, shown);
  if (queue.length === 0) {
    state.pending = [];
    return null;
  }
  const earlier = ctx.delivery === "inline";
  const fitted = fitItems(
    queue,
    sources,
    (items) => renderBriefing(items, sources, ctx, { shown, ...earlier ? { earlier } : {} }),
    budget.remaining - reserve,
    budget.total
  );
  settle(state, fitted.items);
  state.pending = [...fitted.rest];
  budget.spend(fitted.text);
  return fitted.text;
}

// src/scan/comments.ts
import { createHash } from "node:crypto";
import { basename as basename2, join as join9 } from "node:path";
var SLASH = /* @__PURE__ */ new Set([
  ".cs",
  ".ts",
  ".tsx",
  ".mts",
  ".cts",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".tsp",
  ".go",
  ".rs",
  ".java",
  ".kt",
  ".kts",
  ".scala",
  ".groovy",
  ".dart",
  ".swift",
  ".php",
  ".c",
  ".cc",
  ".cpp",
  ".h",
  ".hpp",
  ".m",
  ".mm"
]);
var HASH = /* @__PURE__ */ new Set([
  ".conf",
  ".yml",
  ".yaml",
  ".sh",
  ".bash",
  ".zsh",
  ".py",
  ".rb",
  ".toml",
  ".ps1",
  ".psm1",
  ".tf",
  ".r",
  ".pl"
]);
var DIRECTIVE = /^(\/\/|#)\s*(@ts-|eslint-|prettier-|ReSharper |#?(end)?region\b|<auto-generated|yaml-language-server:|noqa\b|type:\s*ignore|pylint:|mypy:|rubocop:)/;
function syntaxOf(file) {
  if (file.startsWith("node_modules/") || file.includes("/node_modules/")) return null;
  const name = basename2(file);
  if (name === "Dockerfile" || name.startsWith("Dockerfile.")) return "hash";
  const dot = name.lastIndexOf(".");
  const ext = dot > 0 ? name.slice(dot).toLowerCase() : "";
  if (SLASH.has(ext)) return "slash";
  if (HASH.has(ext)) return "hash";
  return null;
}
function scanComments(file, content, syntax, minLines, exempt = []) {
  const lines = content.split(/\r?\n/);
  const blocks = [];
  const add = (start, end) => {
    if (end - start + 1 < minLines) return;
    const body = lines.slice(start, end + 1).map((l) => l.trim());
    blocks.push({ file, line: start + 1, end: end + 1, first: body[0], text: body.join("\n") });
  };
  const isExempt = (t) => DIRECTIVE.test(t) || exempt.some((p) => t.replace(/^(\/\/|#|\/\*)\s*/, "").startsWith(p));
  const isLine = (t) => !isExempt(t) && (syntax === "slash" ? t.startsWith("//") && !t.startsWith("///") : t.startsWith("#") && !t.startsWith("#!"));
  let run2 = -1;
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (isLine(t)) {
      if (run2 < 0) run2 = i;
      continue;
    }
    if (run2 >= 0) add(run2, i - 1);
    run2 = -1;
    if (syntax === "slash" && t.startsWith("/*")) {
      let end = i;
      while (end < lines.length - 1 && !lines[end].includes("*/", end === i ? lines[i].indexOf("/*") + 2 : 0)) end++;
      if (!t.startsWith("/**") && !isExempt(t)) add(i, end);
      i = end;
    }
  }
  if (run2 >= 0) add(run2, lines.length - 1);
  return blocks;
}
function commentsIn(root, file, settings, cfg, minLines) {
  if (normalizeRepoPath(file) === cfg.tags || isSkippedPath(cfg.skip, file)) return [];
  const syntax = syntaxOf(file);
  if (!syntax) return [];
  const text = readTextFile(join9(root, file));
  if (text === null) return [];
  return scanComments(file, text, syntax, minLines ?? settings.maxLines + 1, settings.exempt);
}
function longComments(root, files, minLines) {
  if (files.length === 0) return [];
  const cfg = config(root);
  const settings = cfg.comments ?? COMMENT_DEFAULTS;
  return files.flatMap((f) => commentsIn(root, f, settings, cfg, minLines));
}
function changedLines(root, ref) {
  const changed = /* @__PURE__ */ new Map();
  let base;
  if (ref === "HEAD") {
    const head = resolveHead(root);
    if (head === null) {
      for (const f of listFiles(root)) changed.set(f, "all");
      return changed;
    }
    base = head;
  } else {
    base = mergeBase(root, ref);
  }
  let file = "";
  let inHeader = false;
  const diff = git(
    [
      "-c",
      "core.quotepath=false",
      "diff",
      "-M",
      "-U0",
      "--no-color",
      "--no-ext-diff",
      "--no-textconv",
      "--src-prefix=a/",
      "--dst-prefix=b/",
      base
    ],
    root
  );
  for (const line of diff.split("\n")) {
    if (line.startsWith("diff --git ")) {
      inHeader = true;
      file = "";
      continue;
    }
    if (inHeader && line.startsWith("+++ ")) {
      file = line === "+++ /dev/null" ? "" : line.slice(6).replace(/\t$/, "");
      continue;
    }
    if (!line.startsWith("@@ ")) continue;
    inHeader = false;
    const hunk = /^@@ -\S+ \+(\d+)(?:,(\d+))? @@/.exec(line);
    if (!hunk || !file) continue;
    const start = Number(hunk[1]);
    const count = hunk[2] === void 0 ? 1 : Number(hunk[2]);
    const existing = changed.get(file);
    const set = existing instanceof Set ? existing : /* @__PURE__ */ new Set();
    for (let n = start; n < start + count; n++) set.add(n);
    changed.set(file, set);
  }
  for (const f of untrackedFiles(root)) {
    changed.set(f, "all");
  }
  return changed;
}
var isWhy = (b, tag) => b.first.replace(/^(\/\/|\/\*|#)\s*/, "").startsWith(tag);
function changedComments(root, ref, near = 0, only) {
  const cfg = config(root);
  const settings = cfg.comments ?? COMMENT_DEFAULTS;
  const { whyTag } = settings;
  const blocks = [];
  const wanted = only ? new Set(only) : null;
  for (const [file, lines] of changedLines(root, ref)) {
    if (wanted && !wanted.has(file)) continue;
    const touched = (from, to) => {
      if (lines === "all") return true;
      for (let n = from; n <= to; n++) if (lines.has(n)) return true;
      return false;
    };
    for (const block of commentsIn(root, file, settings, cfg)) {
      if (touched(block.line, block.end)) blocks.push(block);
      else if (near > 0 && !isWhy(block, whyTag) && touched(block.line - near, block.end + near)) blocks.push(block);
    }
  }
  return blocks;
}
function whyComments(blocks, text, tag) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  return blocks.filter((b) => {
    if (!isWhy(b, tag)) return false;
    const body = b.text.toLowerCase();
    return words.every((w) => body.includes(w));
  });
}
function blockKey(b) {
  return `${b.file}#${createHash("sha1").update(b.text).digest("hex").slice(0, 12)}`;
}
function formatBlock(b) {
  return `${b.file}:${b.line}  ${b.first}`;
}

// src/hooks/state.ts
import { createHash as createHash2 } from "node:crypto";
import {
  existsSync as existsSync7,
  mkdirSync as mkdirSync4,
  readFileSync as readFileSync5,
  renameSync,
  rmSync,
  statSync as statSync4,
  writeFileSync as writeFileSync3
} from "node:fs";
import { join as join11 } from "node:path";

// src/core/state-dir.ts
import { lstatSync, mkdirSync as mkdirSync3, statSync as statSync3 } from "node:fs";
import { tmpdir } from "node:os";
import { join as join10, resolve as resolve2 } from "node:path";
function getErrnoCode(err) {
  if (err !== null && typeof err === "object" && "code" in err) {
    const code = err.code;
    return typeof code === "string" ? code : void 0;
  }
  return void 0;
}
function defaultStateDir() {
  const envDir = process.env.CHOCHIN_STATE_DIR;
  if (typeof envDir === "string" && envDir.length > 0) {
    return resolve2(envDir);
  }
  const uid = typeof process.getuid === "function" ? process.getuid() : null;
  return join10(tmpdir(), `chochin-${uid ?? "user"}`);
}
function resolveStateDir(stateDir, create) {
  const dir = stateDir !== void 0 ? stateDir : defaultStateDir();
  const getuid = typeof process.getuid === "function" ? process.getuid.bind(process) : null;
  let st;
  try {
    st = getuid ? lstatSync(dir) : statSync3(dir);
  } catch (err) {
    if (getErrnoCode(err) !== "ENOENT") throw err;
    if (!create) return null;
    mkdirSync3(dir, { recursive: true, mode: 448 });
    st = getuid ? lstatSync(dir) : statSync3(dir);
  }
  if (getuid) {
    if (st.isSymbolicLink()) {
      throw new Error(`chochin: refusing to use unsafe state directory ${dir}`);
    }
    if (!st.isDirectory()) {
      throw new Error(`chochin: state directory path is not a directory: ${dir}`);
    }
    if (st.uid !== getuid() || (st.mode & 18) !== 0) {
      throw new Error(`chochin: refusing to use unsafe state directory ${dir}`);
    }
  } else if (!st.isDirectory()) {
    throw new Error(`chochin: state directory path is not a directory: ${dir}`);
  }
  return dir;
}
function existingStateDir() {
  try {
    return resolveStateDir(void 0, false);
  } catch {
    return null;
  }
}

// src/hooks/state.ts
var LOCK_RETRY_MS = 5;
var LOCK_TIMEOUT_MS = 250;
var STALE_LOCK_MS = 5e3;
var RENAME_RETRIES = 5;
var RENAME_RETRY_MS = 5;
var SLEEP_BUF = new Int32Array(new SharedArrayBuffer(4));
function sleepMs(ms) {
  Atomics.wait(SLEEP_BUF, 0, 0, ms);
}
function emptyState() {
  return { shown: [], flagged: [], roots: [], pending: [] };
}
function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function normalizeFiles(raw) {
  const out = {};
  if (!isRecord(raw)) return out;
  for (const [root, rels] of Object.entries(raw)) {
    if (!Array.isArray(rels)) continue;
    const kept = rels.filter((x) => typeof x === "string" && x.length > 0);
    if (kept.length > 0) out[root] = kept;
  }
  return out;
}
function normalizeShell(raw) {
  const out = {};
  if (!isRecord(raw)) return out;
  for (const [id, entry] of Object.entries(raw)) {
    if (!isRecord(entry) || typeof entry.at !== "number" || !Number.isFinite(entry.at)) continue;
    if (!Array.isArray(entry.roots)) continue;
    const roots = [...new Set(entry.roots.filter((r) => typeof r === "string" && r.length > 0))];
    if (roots.length > 0) out[id] = { at: entry.at, roots };
  }
  return out;
}
function normalizePendingItem(raw) {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw;
  if (typeof obj.sourceId !== "string" || obj.sourceId.length === 0) return null;
  if (!Array.isArray(obj.keys) || obj.keys.length === 0 || !obj.keys.every((k) => typeof k === "string" && k.length > 0)) {
    return null;
  }
  if (obj.data === null || typeof obj.data !== "object" || Array.isArray(obj.data)) return null;
  const marks = Array.isArray(obj.marks) ? obj.marks.filter((k) => typeof k === "string" && k.length > 0) : [];
  return {
    sourceId: obj.sourceId,
    keys: [...obj.keys],
    ...marks.length > 0 ? { marks } : {},
    data: obj.data
  };
}
function normalizeState(raw) {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return emptyState();
  const obj = raw;
  const pending = [];
  if (Array.isArray(obj.pending)) {
    for (const entry of obj.pending) {
      const normalized = normalizePendingItem(entry);
      if (normalized) pending.push(normalized);
    }
  }
  const files = normalizeFiles(obj.files);
  const shell = normalizeShell(obj.shell);
  const background = normalizeShell(obj.background);
  return {
    ...Object.keys(files).length > 0 ? { files } : {},
    ...Object.keys(shell).length > 0 ? { shell } : {},
    ...Object.keys(background).length > 0 ? { background } : {},
    shown: Array.isArray(obj.shown) ? obj.shown.filter((x) => typeof x === "string") : [],
    flagged: Array.isArray(obj.flagged) ? obj.flagged.filter((x) => typeof x === "string") : [],
    roots: Array.isArray(obj.roots) ? obj.roots.filter((x) => typeof x === "string") : [],
    pending,
    ...typeof obj.lastStopBlock === "string" ? { lastStopBlock: obj.lastStopBlock } : {}
  };
}
function sessionFile(dir, scopeKey2) {
  const hash = createHash2("sha256").update(scopeKey2).digest("hex").slice(0, 24);
  return join11(dir, `chochin-session-${hash}.json`);
}
function acquireLock(lockDir) {
  const deadline = Date.now() + LOCK_TIMEOUT_MS;
  for (; ; ) {
    try {
      mkdirSync4(lockDir, { mode: 448 });
      return;
    } catch (err) {
      if (getErrnoCode(err) !== "EEXIST") throw err;
    }
    try {
      const st = statSync4(lockDir);
      if (Date.now() - st.mtimeMs > STALE_LOCK_MS) {
        const stale = `${lockDir}.stale.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}`;
        renameSync(lockDir, stale);
        rmSync(stale, { recursive: true, force: true });
        continue;
      }
    } catch {
    }
    if (Date.now() >= deadline) {
      throw new Error(`chochin: timed out waiting for session lock ${lockDir}`);
    }
    sleepMs(LOCK_RETRY_MS);
  }
}
function releaseLock(lockDir) {
  try {
    rmSync(lockDir, { recursive: true, force: true });
  } catch {
  }
}
function readStateFile(path) {
  if (!existsSync7(path)) return emptyState();
  try {
    return normalizeState(JSON.parse(readFileSync5(path, "utf8")));
  } catch {
    return emptyState();
  }
}
function writeStateAtomic(path, serialized) {
  const tmp = `${path}.tmp.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}`;
  try {
    writeFileSync3(tmp, serialized, { mode: 384 });
    for (let attempt = 0; ; attempt++) {
      try {
        renameSync(tmp, path);
        return;
      } catch (err) {
        const code = getErrnoCode(err);
        if ((code === "EPERM" || code === "EACCES") && attempt < RENAME_RETRIES) {
          sleepMs(RENAME_RETRY_MS);
          continue;
        }
        throw err;
      }
    }
  } catch (err) {
    try {
      rmSync(tmp, { force: true });
    } catch {
    }
    throw err;
  }
}
var FileSessionStore = class {
  stateDir;
  constructor(stateDir) {
    this.stateDir = stateDir;
  }
  /** Resolves the session JSON file path for `scopeKey`, or `null` if the state directory does not exist yet. */
  sessionFilePath(scopeKey2) {
    const dir = resolveStateDir(this.stateDir, false);
    return dir ? sessionFile(dir, scopeKey2) : null;
  }
  read(scopeKey2) {
    if (!scopeKey2) return emptyState();
    const dir = resolveStateDir(this.stateDir, false);
    if (!dir) return emptyState();
    return readStateFile(sessionFile(dir, scopeKey2));
  }
  update(scopeKey2, fn) {
    if (!scopeKey2) return fn(emptyState());
    const dir = resolveStateDir(this.stateDir, true);
    if (!dir) return fn(emptyState());
    const path = sessionFile(dir, scopeKey2);
    const lockDir = `${path}.lock`;
    acquireLock(lockDir);
    try {
      const state = readStateFile(path);
      const before = JSON.stringify(state);
      const result = fn(state);
      const after = JSON.stringify(state);
      if (after !== before) writeStateAtomic(path, after);
      return result;
    } finally {
      releaseLock(lockDir);
    }
  }
  clearAgent(agentKey, keep) {
    if (!agentKey) return;
    this.update(agentKey, (state) => {
      state.shown = keep ? state.shown.filter(keep) : [];
    });
  }
};
function seen(root, key) {
  return `${root}\0${key}`;
}
function noteKnown(state, root, slugs) {
  if (slugs.length === 0) return;
  state.shown = [.../* @__PURE__ */ new Set([...state.shown, ...slugs.map((slug) => seen(root, slug))])];
}
function noteFiles(state, root, rels) {
  if (rels.length === 0) return;
  if (!state.roots.includes(root)) state.roots.push(root);
  const current = state.files?.[root] ?? [];
  const added = rels.filter((r) => !current.includes(r));
  if (added.length > 0) state.files = { ...state.files, [root]: [...current, ...added] };
}
function filesNoted(state, root, rels) {
  const current = state.files?.[root] ?? [];
  return state.roots.includes(root) && rels.every((r) => current.includes(r));
}

// src/hooks/checks/comments.ts
function safeChangedComments(root, near, files) {
  try {
    return changedComments(root, "HEAD", near, files);
  } catch {
    return [];
  }
}
var LongCommentStopCheck = class {
  id = "comments";
  prepare({ root, where, flagged, files, ctx }) {
    if (files.length === 0) return null;
    const cfg = readConfig(root);
    const commentsConfig = cfg.errors.length > 0 ? null : cfg.config.comments;
    if (!commentsConfig) return null;
    const seenKeys = new Set(flagged);
    const candidates = [];
    for (const block of safeChangedComments(root, commentsConfig.near, files)) {
      const key = seen(root, blockKey(block));
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      candidates.push({ block, key });
    }
    if (candidates.length === 0) return null;
    return {
      flagKeys: candidates.map((c) => c.key),
      format(claimedKeys) {
        const fresh = candidates.filter((c) => claimedKeys.has(c.key)).map((c) => c.block);
        if (fresh.length === 0) return [];
        const rule = commentsConfig.rule ? `the comment rule in ${commentsConfig.rule}` : "the repo's comment rule";
        return [
          `${fresh.length} comment(s) longer than ${commentsConfig.maxLines} lines in or near your changes${where}. Classify each one by ${rule} before finishing (${ctx.skillName} flow 7, Long comment):`,
          ...fresh.map((b) => `  ${formatBlock(b)}`)
        ];
      }
    };
  }
};

// src/records/lint.ts
var ACCEPTED_SECTIONS = ["Context", "Decision", "Why", "Consequences", "Reuse"];
var UNDECIDED_SECTIONS = ["Context", "Options", "Current state"];
function requiredSectionSets(r) {
  const s = r.status;
  if (s === "undecided") return [UNDECIDED_SECTIONS];
  if (s === "deprecated") return [ACCEPTED_SECTIONS, UNDECIDED_SECTIONS];
  return [ACCEPTED_SECTIONS];
}
var isStringList = (v) => Array.isArray(v) && v.every((x) => typeof x === "string");
function isIsoDate(v) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = /* @__PURE__ */ new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v);
}
function lintFrontmatter(r, error) {
  if (r.frontmatterRaw === null || !r.doc) {
    error("missing frontmatter (--- \u2026 --- at the top of the file)");
    return false;
  }
  if (r.doc.errors.length > 0) {
    for (const e of r.doc.errors) error(`frontmatter: ${e.message.split("\n")[0]}`);
    return false;
  }
  const raw = r.doc.toJS();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    error("frontmatter must be a YAML mapping");
    return false;
  }
  const fm = raw;
  for (const key of Object.keys(fm)) {
    if (!FRONTMATTER_KEYS.includes(key)) error(`unknown frontmatter key "${key}"`);
  }
  if (!isRecordStatus(fm.status)) {
    error(`status must be one of: ${STATUSES.join(", ")}`);
  }
  if (typeof fm.date !== "string" || !isIsoDate(fm.date)) error("date must be an ISO date (YYYY-MM-DD)");
  if (!isStringList(fm.tags)) error("tags must be a list");
  for (const key of ["scope", "supersedes"]) {
    if (key in fm && !isStringList(fm[key])) error(`${key} must be a list of strings`);
  }
  if ("exemplars" in fm && !Array.isArray(fm.exemplars)) error("exemplars must be a list");
  if ("superseded-by" in fm && fm["superseded-by"] !== null && typeof fm["superseded-by"] !== "string") {
    error("superseded-by must be a slug or null");
  }
  return true;
}
function lintSections(r, error) {
  if (r.titles.length !== 1) error(`expected exactly one "# Title" line, found ${r.titles.length}`);
  const names = r.sections.map((s) => s.name);
  const sets = requiredSectionSets(r);
  const fits = sets.find((req2) => req2.every((n, i) => names[i] === n));
  if (fits) {
    for (const n of fits) {
      const s = r.section(n);
      if (s && sectionContent(s.body) === "") error(`## ${n} is empty`);
    }
    return;
  }
  const req = sets.find((set) => set.every((n) => names.includes(n))) ?? sets[0];
  const missing = req.filter((n) => !names.includes(n));
  if (missing.length > 0) error(`missing section(s): ${missing.map((n) => `## ${n}`).join(", ")}`);
  else error(`sections out of order; the first ones must be: ${req.join(", ")}`);
}
function lintLinks(r, bySlug, error) {
  const s = r.status;
  const next = r.fm["superseded-by"] ?? null;
  const prev = isStringList(r.fm.supersedes) ? r.fm.supersedes : [];
  if (s === "undecided" && (next !== null || prev.length > 0)) {
    error("an undecided record neither supersedes nor is superseded");
    return;
  }
  if (s === "superseded" && next === null) error("status superseded needs superseded-by");
  if (s !== "superseded" && next !== null) error(`superseded-by is set but status is ${s}`);
  if (typeof next === "string") {
    const target = bySlug.get(next);
    if (!target) error(`superseded-by names no record: ${next}`);
    else if (!(isStringList(target.fm.supersedes) && target.fm.supersedes.includes(r.slug))) {
      error(`superseded-by ${next}, but ${next} doesn't list ${r.slug} in supersedes`);
    }
  }
  for (const old of prev) {
    const target = bySlug.get(old);
    if (!target) error(`supersedes names no record: ${old}`);
    else if (target.fm["superseded-by"] !== r.slug) {
      error(`supersedes ${old}, but ${old} isn't superseded-by ${r.slug}`);
    }
  }
}
function lintPointers(root, r, files, error) {
  if (r.status === "superseded" || r.status === "deprecated") return;
  const scope = isStringList(r.fm.scope) ? r.fm.scope : [];
  if (r.status !== "undecided" && scope.length === 0) error("scope must list at least one glob");
  scopeErrors(files, scope).forEach(error);
  exemplarErrors(root, files, Array.isArray(r.fm.exemplars) ? r.fm.exemplars : []).forEach(error);
}
function lintAgainstBase(root, ref, bySlug, error, warn) {
  const base = mergeBase(root, ref);
  const dir = recordDir(root);
  const baseFiles = filesAt(root, base, dir).filter((f) => f.endsWith(".md") && f !== `${dir}/README.md`);
  for (const file of baseFiles) {
    const slug = file.slice(dir.length + 1, -3);
    const current = bySlug.get(slug);
    if (!current) {
      error(file, `record was deleted or renamed since ${ref}; slugs are permanent, supersede or deprecate instead`);
      continue;
    }
    const old = AdrRecord.parse(slug, file, showAt(root, base, file));
    if (old.status !== "accepted") continue;
    const before = sectionContent(old.section("Decision")?.body ?? "");
    const after = sectionContent(current.section("Decision")?.body ?? "");
    if (before !== after) {
      warn(file, `## Decision changed on a record accepted at ${ref}; supersede it unless this is a wording fix`);
    }
  }
}
function lint(root, opts = {}) {
  const errors = [];
  const warnings = [];
  const error = (where, message) => {
    errors.push({ where, message });
  };
  const warn = (where, message) => {
    warnings.push({ where, message });
  };
  const cfg = readConfig(root);
  if (cfg.errors.length > 0) {
    for (const message of cfg.errors) error(CONFIG_FILE, message);
    return { errors, warnings, records: 0 };
  }
  const vocab = Vocabulary.load(root);
  for (const message of vocab.errors) error(vocab.file, message);
  const records = new RecordRepository(root).loadAll();
  const bySlug = new Map(records.map((r) => [r.slug, r]));
  const files = listFiles(root);
  for (const r of records) {
    const e = (m) => error(r.file, m);
    if (!SLUG_RE.test(r.slug)) e(`filename "${r.slug}" is not a valid slug (lowercase words joined by -)`);
    const usable = lintFrontmatter(r, e);
    if (usable) {
      const own = r.tags;
      if (own.length < 1 || own.length > MAX_TAGS) e(`needs 1\u2013${MAX_TAGS} tags, has ${own.length}`);
      for (const t of own) if (!vocab.has(t)) e(vocab.unknownTagMessage(t));
      lintLinks(r, bySlug, e);
      lintPointers(root, r, files, e);
    }
    lintSections(r, e);
  }
  for (const m of scanAllMarkers(root)) {
    const where = `${m.file}:${m.line}`;
    const record = bySlug.get(m.slug);
    if (!record) error(where, `marker names no record: ${m.slug}`);
    else if (record.status === "superseded" || record.status === "deprecated") {
      const next = record.supersededBy;
      warn(where, `marker names ${record.status} record ${m.slug}${next ? `; migrate to ${next}` : ""}`);
    }
  }
  const usage = tagUsage(records);
  for (const name of vocab.tags.keys()) {
    if (!usage.has(name)) warn(vocab.file, `tag ${name} is used by no record`);
  }
  if (opts.base) lintAgainstBase(root, opts.base, bySlug, error, warn);
  return { errors, warnings, records: records.length };
}

// src/hooks/checks/lint.ts
var LintStopCheck = class {
  id = "lint";
  prepare({ root, where, ctx }) {
    const { errors } = lint(root);
    if (errors.length === 0) return null;
    return {
      flagKeys: [],
      format() {
        return [
          `${ctx.cliCmd} lint found ${errors.length} error(s)${where}. Fix them before finishing; broken scope or exemplars are fixed with ${ctx.cliCmd} set, never by hand (${ctx.skillName} skill):`,
          ...errors.map((f) => `  ${f.where}: ${f.message}`)
        ];
      }
    };
  }
};

// src/hooks/powershell.ts
import { statSync as statSync7 } from "node:fs";

// src/hooks/shell.ts
import { existsSync as existsSync8, readdirSync as readdirSync4, statSync as statSync6 } from "node:fs";
import { dirname as dirname5, isAbsolute as isAbsolute4, join as join12, resolve as resolve4 } from "node:path";

// src/hooks/grep.ts
import { readdirSync as readdirSync3, statSync as statSync5 } from "node:fs";
import { basename as basename3, dirname as dirname4, isAbsolute as isAbsolute3, resolve as resolve3 } from "node:path";
var MAX_FILES = 50;
var MAX_LINES = 2e3;
var MAX_TRIES = 32;
var MAX_PATH = 1024;
function isFile(abs) {
  try {
    return statSync5(abs).isFile();
  } catch {
    return false;
  }
}
function contentLineFiles(content, bases, named = [], only) {
  const roots = [...new Set(bases)];
  const known = /* @__PURE__ */ new Map();
  const lookup = (prefix) => {
    const hit = known.get(prefix);
    if (hit !== void 0) return hit;
    let found = null;
    const ok = (abs) => only ? only.has(abs) : isFile(abs);
    if (isAbsolute3(prefix)) found = ok(prefix) ? prefix : null;
    else for (const base of roots) {
      const abs = resolve3(base, prefix);
      if (ok(abs)) {
        found = abs;
        break;
      }
    }
    known.set(prefix, found);
    return found;
  };
  const entries = /* @__PURE__ */ new Map();
  const mayExtend = (abs) => {
    const dir = dirname4(abs);
    let names = entries.get(dir);
    if (!names) {
      try {
        names = readdirSync3(dir);
      } catch {
        names = [];
      }
      entries.set(dir, names);
    }
    const base = basename3(abs);
    return names.some((n) => n.length > base.length && n.startsWith(base) && (n[base.length] === ":" || n[base.length] === "-"));
  };
  const files = /* @__PURE__ */ new Set();
  const add = (abs) => {
    if (abs && files.size < MAX_FILES) files.add(abs);
  };
  for (const name of named) add(lookup(name));
  const lines = content.split(/\r?\n/, MAX_LINES);
  for (const line of lines) {
    if (files.size >= MAX_FILES) break;
    if (line.length === 0 || line === "--") continue;
    let tries = 0;
    let best = null;
    for (let i = 1; i < line.length && i <= MAX_PATH && tries < MAX_TRIES; i++) {
      const ch = line[i];
      if (ch !== ":" && ch !== "-") continue;
      tries++;
      const abs = lookup(line.slice(0, i));
      if (abs) {
        best = abs;
        if (!mayExtend(abs)) break;
      }
    }
    add(best);
  }
  return [...files];
}

// src/hooks/shell.ts
var SLUG_SUBCOMMANDS = /* @__PURE__ */ new Set(["show", "new"]);
var VALUE_FLAGS = /* @__PURE__ */ new Set(["-C", "--status", "--supersedes", "--tags", "--scope", "--exemplar", "--reason"]);
var NODE_RUNNERS = /* @__PURE__ */ new Set(["node", "node.exe"]);
var PKG_RUNNERS = /* @__PURE__ */ new Set(["npx", "npx.cmd", "pnpm", "pnpm.cmd", "yarn", "yarn.cmd", "bunx", "bunx.exe"]);
var PKG_RUNNER_SUBCMDS = /* @__PURE__ */ new Set(["exec", "dlx"]);
var DOUBLE_QUOTE_ESCAPES = /* @__PURE__ */ new Set(['"', "\\", "$", "`", "\n"]);
var UNQUOTED_ESCAPES = /* @__PURE__ */ new Set([" ", "	", "\n", "\r", ";", "|", "&", "(", ")", "'", '"', "<", ">", "$", "`"]);
function tokenizeShell(command) {
  const nodes = [];
  let tokens = [];
  let redirectOutIndices = /* @__PURE__ */ new Set();
  let quotedIndices = /* @__PURE__ */ new Set();
  let redirectsOut = false;
  let current = "";
  let hasToken = false;
  let tokenQuoted = false;
  let nextIsRedirectOut = false;
  let quote = null;
  const pendingHeredocs = [];
  let readingHeredocDelim = false;
  let heredocStripTabs = false;
  const flushToken = () => {
    if (!hasToken) return;
    if (readingHeredocDelim) {
      pendingHeredocs.push({ delim: current, stripTabs: heredocStripTabs });
      readingHeredocDelim = false;
      heredocStripTabs = false;
      current = "";
      hasToken = false;
      tokenQuoted = false;
      return;
    }
    if (nextIsRedirectOut) {
      redirectOutIndices.add(tokens.length);
      nextIsRedirectOut = false;
    }
    if (tokenQuoted) quotedIndices.add(tokens.length);
    tokens.push(current);
    current = "";
    hasToken = false;
    tokenQuoted = false;
  };
  const flushSegment = (pipedOut = false) => {
    flushToken();
    nextIsRedirectOut = false;
    if (tokens.length > 0) {
      nodes.push({ type: "segment", tokens, redirectOutIndices, quotedIndices, pipedOut, redirectsOut });
      tokens = [];
      redirectOutIndices = /* @__PURE__ */ new Set();
      quotedIndices = /* @__PURE__ */ new Set();
    }
    redirectsOut = false;
  };
  const consumeHeredocs = (pos) => {
    let idx = pos;
    while (pendingHeredocs.length > 0 && idx < command.length) {
      const nextHeredoc = pendingHeredocs.shift();
      if (!nextHeredoc) break;
      const { delim, stripTabs } = nextHeredoc;
      while (idx < command.length) {
        const nl = command.indexOf("\n", idx);
        const lineEnd = nl === -1 ? command.length : nl;
        const rawLine = command.slice(idx, lineEnd).replace(/\r$/, "");
        const candidate = stripTabs ? rawLine.replace(/^\t+/, "") : rawLine;
        idx = nl === -1 ? command.length : nl + 1;
        if (candidate === delim) break;
      }
    }
    return idx - 1;
  };
  for (let i = 0; i < command.length; i++) {
    const ch = command[i];
    const next = command[i + 1];
    if (quote === "'") {
      if (ch === "'") quote = null;
      else current += ch;
      continue;
    }
    if (quote === '"') {
      if (ch === '"') {
        quote = null;
      } else if (ch === "\\" && next !== void 0 && DOUBLE_QUOTE_ESCAPES.has(next)) {
        if (next !== "\n") current += next;
        i++;
      } else {
        current += ch;
      }
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      hasToken = true;
      tokenQuoted = true;
      continue;
    }
    if (ch === "\\" && next !== void 0 && UNQUOTED_ESCAPES.has(next)) {
      if (next !== "\n") {
        current += next;
        hasToken = true;
      }
      i++;
      continue;
    }
    if (ch === " " || ch === "	" || ch === "\r") {
      flushToken();
      continue;
    }
    if (!hasToken && ch === "#") {
      while (i + 1 < command.length && command[i + 1] !== "\n") i++;
      continue;
    }
    if (ch === "\n") {
      flushSegment();
      if (pendingHeredocs.length > 0) {
        i = consumeHeredocs(i + 1);
      }
      continue;
    }
    if (ch === ";") {
      flushSegment();
      continue;
    }
    if (ch === "|") {
      flushSegment(next !== "|");
      if (next === "|" || next === "&") i++;
      continue;
    }
    if (ch === "&") {
      if (next === "&") {
        flushSegment();
        i++;
        continue;
      }
      if (next === ">") {
        flushToken();
        nextIsRedirectOut = true;
        redirectsOut = true;
        i++;
        if (command[i + 1] === ">") i++;
        continue;
      }
      flushSegment();
      continue;
    }
    if (ch === "(") {
      flushSegment();
      nodes.push({ type: "push" });
      continue;
    }
    if (ch === ")") {
      flushSegment();
      nodes.push({ type: "pop" });
      continue;
    }
    if (ch === ">" || ch === "<") {
      if (hasToken && /^\d+$/.test(current)) {
        current = "";
        hasToken = false;
      } else {
        flushToken();
      }
      if (ch === ">") {
        redirectsOut = true;
        if (next === ">" || next === "&") {
          i++;
          if (next === "&") {
            while (i + 1 < command.length && /\d/.test(command[i + 1])) i++;
          } else {
            nextIsRedirectOut = true;
          }
        } else {
          nextIsRedirectOut = true;
        }
      } else {
        nextIsRedirectOut = false;
        if (next === "<") {
          i++;
          if (command[i + 1] === "<") {
            i++;
          } else {
            heredocStripTabs = command[i + 1] === "-";
            if (heredocStripTabs) i++;
            readingHeredocDelim = true;
          }
        }
      }
      continue;
    }
    current += ch;
    hasToken = true;
  }
  flushSegment();
  return nodes;
}
function tokenBaseLower(token) {
  const normalized = toPosix(token);
  const slash = normalized.lastIndexOf("/");
  return (slash >= 0 ? normalized.slice(slash + 1) : normalized).toLowerCase();
}
function isChochinExecutable(token) {
  return /^chochin(\.(mjs|cjs|js|cmd|bat|exe))?$/.test(tokenBaseLower(token));
}
var ASSIGNMENT_RE = /^[A-Za-z_][A-Za-z0-9_]*=/;
var WRAPPERS = /* @__PURE__ */ new Map([
  ["env", /* @__PURE__ */ new Set(["-u", "--unset", "-C", "--chdir", "-S", "--split-string"])],
  [
    "sudo",
    /* @__PURE__ */ new Set([
      "-u",
      "--user",
      "-g",
      "--group",
      "-p",
      "--prompt",
      "-C",
      "--close-from",
      "-D",
      "--chdir",
      "-r",
      "--role",
      "-t",
      "--type",
      "-U",
      "--other-user",
      "-T",
      "--command-timeout"
    ])
  ],
  ["time", /* @__PURE__ */ new Set(["-o", "--output", "-f", "--format"])],
  ["nice", /* @__PURE__ */ new Set(["-n", "--adjustment"])],
  ["timeout", /* @__PURE__ */ new Set(["-s", "--signal", "-k", "--kill-after"])],
  ["xargs", /* @__PURE__ */ new Set(["-I", "-L", "-n", "-P", "-s", "-d", "-E", "-a", "--max-args", "--max-procs", "--delimiter", "--arg-file"])]
]);
var LEADING_KEYWORDS = /* @__PURE__ */ new Set(["then", "do", "else", "elif", "if", "while", "until", "{", "!"]);
function commandStartIndex(tokens) {
  let i = 0;
  for (; ; ) {
    while (i < tokens.length && (LEADING_KEYWORDS.has(tokens[i]) || ASSIGNMENT_RE.test(tokens[i]))) i++;
    const valued = WRAPPERS.get(tokenBaseLower(tokens[i] ?? ""));
    if (!valued) return i;
    const wrapper = tokenBaseLower(tokens[i]);
    i++;
    while (i < tokens.length) {
      const tok = tokens[i];
      if (tok === "--") {
        i++;
        break;
      }
      if (tok.startsWith("-") && tok !== "-") {
        i += valued.has(tok) ? 2 : 1;
        continue;
      }
      if (wrapper === "env" && ASSIGNMENT_RE.test(tok)) {
        i++;
        continue;
      }
      break;
    }
    if (wrapper === "timeout" && i < tokens.length) i++;
  }
}
function chochinArgStart(tokens, start) {
  if (start >= tokens.length) return -1;
  const cmd = tokens[start];
  if (isChochinExecutable(cmd)) return start + 1;
  const base = tokenBaseLower(cmd);
  if (NODE_RUNNERS.has(base)) {
    let i = start + 1;
    while (i < tokens.length && tokens[i].startsWith("-")) {
      if (["-r", "--require", "-e", "--eval", "-p", "--print", "--import", "--loader", "--conditions", "-C"].includes(
        tokens[i]
      )) {
        i += 2;
      } else {
        i++;
      }
    }
    if (i < tokens.length && isChochinExecutable(tokens[i])) return i + 1;
    return -1;
  }
  if (PKG_RUNNERS.has(base)) {
    let i = start + 1;
    while (i < tokens.length) {
      const tok = tokens[i];
      if (tok === "--") {
        i++;
        break;
      }
      if (tok.startsWith("-")) {
        if (["-p", "--package", "-c", "--call"].includes(tok)) i += 2;
        else i++;
        continue;
      }
      if (PKG_RUNNER_SUBCMDS.has(tok.toLowerCase())) {
        i++;
        continue;
      }
      break;
    }
    if (i < tokens.length && isChochinExecutable(tokens[i])) return i + 1;
    return -1;
  }
  return -1;
}
function extractChochinSlugs(args, base) {
  let targetDir = base;
  let i = 0;
  while (i < args.length) {
    const tok = args[i];
    if (tok === "-C" && i + 1 < args.length) {
      targetDir = resolveFrom(targetDir, args[i + 1]);
      i += 2;
      continue;
    }
    if (tok.startsWith("-")) {
      i++;
      continue;
    }
    break;
  }
  const subcmd = args[i];
  if (!subcmd || !SLUG_SUBCOMMANDS.has(subcmd)) return { targetDir, slugs: [] };
  i++;
  const slugs = [];
  let afterDoubleDash = false;
  for (; i < args.length; i++) {
    const tok = args[i];
    if (!afterDoubleDash) {
      if (tok === "--") {
        afterDoubleDash = true;
        continue;
      }
      if (tok === "-C" && i + 1 < args.length) {
        targetDir = resolveFrom(targetDir, args[i + 1]);
        i++;
        continue;
      }
      if (VALUE_FLAGS.has(tok)) {
        i++;
        continue;
      }
      if (tok.startsWith("-")) continue;
    }
    if (SLUG_RE.test(tok)) slugs.push(tok);
  }
  return { targetDir, slugs };
}
var CONTENT_COMMANDS = /* @__PURE__ */ new Set([
  "cat",
  "head",
  "tail",
  "less",
  "more",
  "nl",
  "bat",
  "sed",
  "awk",
  "cut",
  "sort",
  "uniq",
  "diff",
  "jq",
  "xxd",
  "od",
  "strings",
  "tac",
  "column"
]);
var GIT_VALUE_OPTIONS = /* @__PURE__ */ new Set(["-C", "-c", "--git-dir", "--work-tree", "--namespace", "--exec-path"]);
var GIT_NO_CONTENT = /* @__PURE__ */ new Set([
  "--stat",
  "--numstat",
  "--shortstat",
  "--name-only",
  "--name-status",
  "--quiet",
  "--compact-summary",
  "--dirstat",
  "--summary"
]);
var GIT_PATCH = /* @__PURE__ */ new Set(["-p", "-u", "--patch"]);
var GREP_NO_CONTENT_LONG = /* @__PURE__ */ new Set([
  "--files-with-matches",
  "--files-without-match",
  "--count",
  "--count-matches",
  "--quiet",
  "--silent"
]);
var RG_NO_CONTENT_LONG = /* @__PURE__ */ new Set(["--files"]);
var GIT_GREP_NO_CONTENT_LONG = /* @__PURE__ */ new Set(["--name-only"]);
var GREP_NO_CONTENT_SHORT = /* @__PURE__ */ new Set(["l", "L", "c", "q"]);
var RG_NO_CONTENT_SHORT = /* @__PURE__ */ new Set(["l", "c", "q"]);
var GREP_NO_PATH_SHORT = /* @__PURE__ */ new Set(["h"]);
var RG_NO_PATH_SHORT = /* @__PURE__ */ new Set(["I"]);
var GREP_VALUE_SHORT = /* @__PURE__ */ new Set(["e", "f", "m", "A", "B", "C", "d", "D"]);
var RG_VALUE_SHORT = /* @__PURE__ */ new Set(["e", "f", "m", "A", "B", "C", "g", "t", "T", "E", "j", "M", "r"]);
function gitSubcommand(tokens, start) {
  for (let i = start + 1; i < tokens.length; i++) {
    const tok = tokens[i];
    if (GIT_VALUE_OPTIONS.has(tok)) {
      i++;
      continue;
    }
    if (tok.startsWith("-")) continue;
    return { name: tok, index: i };
  }
  return null;
}
function grepPrintsNoContent(tokens, start, kind) {
  const rg = kind === "rg";
  const extraLong = rg ? RG_NO_CONTENT_LONG : kind === "git-grep" ? GIT_GREP_NO_CONTENT_LONG : null;
  return grepHasFlag(
    tokens,
    start,
    kind,
    rg ? RG_NO_CONTENT_SHORT : GREP_NO_CONTENT_SHORT,
    (name) => GREP_NO_CONTENT_LONG.has(name) || (extraLong?.has(name) ?? false)
  );
}
function grepOmitsPaths(tokens, start, kind) {
  return grepHasFlag(tokens, start, kind, kind === "rg" ? RG_NO_PATH_SHORT : GREP_NO_PATH_SHORT, (name) => name === "--no-filename");
}
function grepHasFlag(tokens, start, kind, short, long) {
  const valueShort = kind === "rg" ? RG_VALUE_SHORT : GREP_VALUE_SHORT;
  for (let i = start + 1; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok === "--") break;
    if (tok.startsWith("--")) {
      if (long(tok.split("=")[0])) return true;
      continue;
    }
    if (!tok.startsWith("-") || tok === "-") continue;
    const flags = tok.slice(1);
    for (let c = 0; c < flags.length; c++) {
      if (short.has(flags[c])) return true;
      if (valueShort.has(flags[c])) {
        if (c === flags.length - 1) i++;
        break;
      }
    }
  }
  return false;
}
function showsContent(tokens, start) {
  const cmd = tokenBaseLower(tokens[start] ?? "").replace(/\.exe$/, "");
  if (CONTENT_COMMANDS.has(cmd)) return true;
  if (cmd === "git") {
    const sub = gitSubcommand(tokens, start);
    if (!sub) return false;
    const subArgs = tokens.slice(sub.index + 1);
    const end = subArgs.indexOf("--");
    const opts = end === -1 ? subArgs : subArgs.slice(0, end);
    const patch = opts.some((t) => GIT_PATCH.has(t));
    switch (sub.name) {
      case "diff":
      case "show":
        return patch || !opts.some(
          (t) => GIT_NO_CONTENT.has(t.split("=")[0]) || sub.name === "show" && (t === "-s" || t === "--no-patch")
        );
      case "log":
        return patch;
      case "blame":
        return true;
      case "grep":
        return !grepPrintsNoContent(tokens, sub.index, "git-grep");
      case "cat-file":
        return opts.includes("-p");
      default:
        return false;
    }
  }
  if (cmd === "grep" || cmd === "egrep" || cmd === "fgrep") return !grepPrintsNoContent(tokens, start, "grep");
  if (cmd === "rg") return !grepPrintsNoContent(tokens, start, "rg");
  return false;
}
var WHOLE_COMMANDS = /* @__PURE__ */ new Set(["cat", "bat", "less", "more"]);
var VIEW_COMMANDS = /* @__PURE__ */ new Set(["cat", "head", "sed"]);
var MAX_EXPANSIONS = 200;
var MAX_OUTPUT_LINES = 2e4;
var MAX_OUTPUT_FILES = 50;
var GLOB_CHARS2 = /[*?[]/;
var SHELL_ERROR_LINE = /^(?:\(eval\)|-?(?:ba|z|da|k)?sh):.*?(?:no matches found|command not found|no such file or directory|syntax error|parse error)/i;
var FILE_ERROR_LINE = /^[^\s:]+: .*?: (?:no such file or directory|permission denied|is a directory|not a directory)/i;
function outputLines(output) {
  return output.split(/\r?\n/, MAX_OUTPUT_LINES).filter((line) => line.trim().length > 0);
}
function onlyShellErrors(output) {
  const lines = outputLines(output);
  return lines.length > 0 && lines.every((line) => SHELL_ERROR_LINE.test(line));
}
function printedOutput(output) {
  return outputLines(output).some((line) => !SHELL_ERROR_LINE.test(line) && !FILE_ERROR_LINE.test(line));
}
function sedPrintsOnly(tokens, start) {
  const opts = tokens.slice(start + 1).filter((t) => t.startsWith("-"));
  const quiet = opts.some((t) => t === "--quiet" || t === "--silent" || /^-[a-zA-Z]*n[a-zA-Z]*$/.test(t));
  const inPlace = opts.some((t) => t.startsWith("--in-place") || /^-[a-zA-Z]*i/.test(t));
  return quiet && !inPlace;
}
var SED_LINE_RANGE = /^\s*\d+\s*(?:,\s*(?:\d+|\$)\s*)?p\s*$/;
function sedPrintsLineRange(tokens, start) {
  const scripts = [];
  let operandScript = null;
  for (let i = start + 1; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === "-f" || t.startsWith("--file") || /^-[a-zA-Z]*f/.test(t)) return false;
    if (t === "--expression" || /^-[a-zA-Z]*e$/.test(t)) scripts.push(tokens[++i] ?? "");
    else if (t.startsWith("--expression=")) scripts.push(t.slice("--expression=".length));
    else if (!t.startsWith("-") && operandScript === null) operandScript = t;
  }
  if (scripts.length === 0 && operandScript !== null) scripts.push(operandScript);
  return scripts.length > 0 && scripts.every((s) => SED_LINE_RANGE.test(s));
}
function batRange(tokens, start) {
  return tokens.slice(start + 1).some((t) => t === "-r" || /^-r\d/.test(t) || t.split("=")[0] === "--line-range");
}
function expandBraces(word) {
  const out = [];
  const walk = (w) => {
    if (out.length >= MAX_EXPANSIONS) return;
    for (let open = w.indexOf("{"); open !== -1; open = w.indexOf("{", open + 1)) {
      let depth = 0;
      let close = -1;
      const commas = [];
      for (let i = open; i < w.length; i++) {
        if (w[i] === "{") depth++;
        else if (w[i] === "}" && --depth === 0) {
          close = i;
          break;
        } else if (w[i] === "," && depth === 1) commas.push(i);
      }
      if (close === -1) break;
      if (commas.length === 0) continue;
      const pre = w.slice(0, open);
      const post = w.slice(close + 1);
      let from = open + 1;
      for (const at of [...commas, close]) {
        walk(pre + w.slice(from, at) + post);
        from = at + 1;
      }
      return;
    }
    out.push(w);
  };
  walk(word);
  return out;
}
function globPartRegExp(part) {
  let re = "^";
  for (let i = 0; i < part.length; i++) {
    const ch = part[i];
    if (ch === "*") re += ".*";
    else if (ch === "?") re += ".";
    else if (ch === "[") {
      const close = part.indexOf("]", part[i + 1] === "]" || part[i + 1] === "!" ? i + 2 : i + 1);
      if (close === -1) {
        re += "\\[";
        continue;
      }
      const cls = part.slice(i + 1, close);
      re += `[${cls.startsWith("!") ? `^${cls.slice(1)}` : cls}]`;
      i = close;
    } else re += ch.replace(/[.+^${}()|\\\]]/g, "\\$&");
  }
  try {
    return new RegExp(`${re}$`);
  } catch {
    return null;
  }
}
var MAX_GLOBSTAR_DIRS = 2e3;
function dirsBelow(dir) {
  const out = [dir];
  for (let k = 0; k < out.length && out.length < MAX_GLOBSTAR_DIRS; k++) {
    let entries;
    try {
      entries = readdirSync4(out[k], { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries.sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
      if (out.length >= MAX_GLOBSTAR_DIRS) break;
      if (!entry.isDirectory() || entry.name.startsWith(".") || entry.name === "node_modules") continue;
      out.push(join12(out[k], entry.name));
    }
  }
  return out;
}
function expandGlob(word, base, opts = {}) {
  const literal = [resolve4(base, word)];
  if (!GLOB_CHARS2.test(word)) return literal;
  const parts = word.split("/");
  const absolute = isAbsolute4(word);
  let paths = [absolute ? `${parts[0]}/` : base];
  for (let k = absolute ? 1 : 0; k < parts.length; k++) {
    const part = parts[k];
    if (part === "" || part === ".") continue;
    const next = [];
    if (!GLOB_CHARS2.test(part)) {
      for (const p of paths) next.push(join12(p, part));
    } else if (opts.globstar && part === "**" && k < parts.length - 1) {
      const dirs = /* @__PURE__ */ new Set();
      for (const p of paths) {
        for (const d of dirsBelow(p)) {
          if (dirs.size >= MAX_GLOBSTAR_DIRS) break;
          dirs.add(d);
        }
      }
      next.push(...dirs);
    } else {
      const re = globPartRegExp(part);
      if (!re) return literal;
      for (const p of paths) {
        let names;
        try {
          names = readdirSync4(p).sort();
        } catch {
          continue;
        }
        for (const name of names) {
          if (next.length >= MAX_EXPANSIONS) break;
          if (name.startsWith(".") && !part.startsWith(".")) continue;
          if (re.test(name)) next.push(join12(p, name));
        }
      }
    }
    paths = next;
    if (paths.length === 0) return literal;
  }
  return paths;
}
function gitTop(dir) {
  for (let d = dir; ; d = dirname5(d)) {
    if (existsSync8(join12(d, ".git"))) return d;
    if (dirname5(d) === d) return null;
  }
}
function revPath(word) {
  if (/^[A-Za-z]:[\\/]/.test(word)) return null;
  const rest = /^:[0-3]:/.test(word) ? word.slice(3) : word.includes(":") ? word.slice(word.indexOf(":") + 1) : null;
  if (rest === null || rest === "" || rest.startsWith("/")) return null;
  return rest;
}
function isFilePath(abs) {
  try {
    return statSync6(abs).isFile();
  } catch {
    return false;
  }
}
function diffHeaderFiles(output, top, base) {
  const files = /* @__PURE__ */ new Set();
  for (const line of output.split(/\r?\n/, MAX_OUTPUT_LINES)) {
    if (files.size >= MAX_OUTPUT_FILES) break;
    if (!line.startsWith("+++ ")) continue;
    let path = line.slice(4).replace(/\t+$/, "");
    if (path.startsWith('"') && path.endsWith('"') && path.length > 1) path = path.slice(1, -1).replace(/\\(.)/g, "$1");
    if (path === "/dev/null") continue;
    const names = path.startsWith("b/") ? [path.slice(2), path] : [path];
    const hit = names.flatMap((n) => [resolve4(top, n), resolve4(base, n)]).find(isFilePath);
    if (hit) files.add(hit);
  }
  return [...files];
}
function grepKind(word, gitSub) {
  return gitSub !== null ? "git-grep" : word === "rg" ? "rg" : "grep";
}
function outputKind(cmd, gitSub) {
  if (gitSub !== null) {
    if (gitSub === "grep") return "lines";
    return gitSub === "diff" || gitSub === "show" || gitSub === "log" ? "patch" : null;
  }
  return cmd === "grep" || cmd === "egrep" || cmd === "fgrep" || cmd === "rg" ? "lines" : null;
}
function parseShellCommand(command, cwd, opts = {}) {
  const findRoot2 = opts.findRoot ?? findRoot;
  const globstar = opts.globstar ?? false;
  const files = [];
  const seenFiles = /* @__PURE__ */ new Set();
  const wholeFiles = /* @__PURE__ */ new Set();
  const searched = /* @__PURE__ */ new Set();
  const shownOtherwise = /* @__PURE__ */ new Set();
  const viewedWhole = /* @__PURE__ */ new Set();
  const slugsByRoot = /* @__PURE__ */ new Map();
  if (opts.stdout !== void 0 && onlyShellErrors(opts.stdout)) {
    return { files, wholeFiles, searchFiles: searched, viewedWhole, knownSlugsByRoot: /* @__PURE__ */ new Map() };
  }
  const addFile = (abs) => {
    if (seenFiles.has(abs)) return;
    seenFiles.add(abs);
    files.push(abs);
  };
  let base = cwd;
  const baseStack = [];
  for (const node of tokenizeShell(command)) {
    if (node.type === "push") {
      baseStack.push(base);
      continue;
    }
    if (node.type === "pop") {
      const popped = baseStack.pop();
      if (popped !== void 0) base = popped;
      continue;
    }
    const { tokens, redirectOutIndices, quotedIndices } = node;
    const start = commandStartIndex(tokens);
    if (start >= tokens.length) continue;
    const cmd = tokens[start];
    if (cmd === "cd") {
      let target = null;
      for (let i = start + 1; i < tokens.length; i++) {
        const tok = tokens[i];
        if (tok === "--") {
          target = tokens[i + 1] ?? null;
          break;
        }
        if (tok === "-") {
          target = null;
          break;
        }
        if (tok.startsWith("-")) continue;
        target = tok;
        break;
      }
      const abs = target && !target.startsWith("~") ? resolveFrom(base, target) : null;
      if (abs) {
        try {
          if (statSync6(abs).isDirectory()) base = abs;
        } catch {
        }
      }
      continue;
    }
    const argStart = chochinArgStart(tokens, start);
    if (argStart !== -1) {
      const { targetDir, slugs } = extractChochinSlugs(tokens.slice(argStart), base);
      if (slugs.length > 0 && targetDir) {
        const root = findRoot2(targetDir);
        if (root) {
          const set = slugsByRoot.get(root) ?? /* @__PURE__ */ new Set();
          slugs.forEach((s) => set.add(s));
          slugsByRoot.set(root, set);
        }
      }
      continue;
    }
    if (!showsContent(tokens, start)) continue;
    const word = tokenBaseLower(cmd).replace(/\.exe$/, "");
    let argBase = base;
    let argFrom = start + 1;
    let gitSub = null;
    if (word === "git") {
      const sub = gitSubcommand(tokens, start);
      if (!sub) continue;
      for (let i = start + 1; i < sub.index; i++) {
        if (tokens[i] === "-C" && i + 1 < sub.index) argBase = resolveFrom(argBase, tokens[++i]);
        else if (GIT_VALUE_OPTIONS.has(tokens[i])) i++;
      }
      argFrom = sub.index + 1;
      gitSub = sub.name;
    }
    const whole = !node.pipedOut && WHOLE_COMMANDS.has(word) && !(word === "bat" && batRange(tokens, start));
    const kind = outputKind(word, gitSub);
    const operands = [];
    const seenOperands = /* @__PURE__ */ new Set();
    let sawDir = false;
    const take = (abs) => {
      let isFile2 = false;
      try {
        const st = statSync6(abs);
        isFile2 = st.isFile();
        if (st.isDirectory()) sawDir = true;
      } catch {
      }
      if (!isFile2 || seenOperands.has(abs)) return;
      seenOperands.add(abs);
      operands.push(abs);
    };
    for (let i = argFrom; i < tokens.length; i++) {
      if (redirectOutIndices.has(i)) continue;
      const tok = tokens[i];
      if (!tok || tok.startsWith("-") || isChochinExecutable(tok)) continue;
      if (argBase === null) {
        if (quotedIndices.has(i)) {
          if (isAbsolute4(tok)) take(resolve4(tok));
        } else {
          for (const one of expandBraces(tok)) if (isAbsolute4(one)) for (const abs of expandGlob(one, one, { globstar })) take(abs);
        }
        continue;
      }
      const inRev = gitSub === "show" || gitSub === "cat-file" ? revPath(tok) : null;
      if (inRev !== null && !existsSync8(resolve4(argBase, tok))) {
        const relToDir = inRev.startsWith("./") || inRev.startsWith("../");
        take(resolve4(relToDir ? argBase : gitTop(argBase) ?? argBase, inRev));
        continue;
      }
      if (quotedIndices.has(i)) take(resolve4(argBase, tok));
      else for (const one of expandBraces(tok)) for (const abs of expandGlob(one, argBase, { globstar })) take(abs);
    }
    const out = opts.stdout;
    if (kind === "lines" && out !== void 0) {
      const printed = printedOutput(out);
      const pathless = !sawDir && operands.length > 1 && grepOmitsPaths(tokens, gitSub === null ? start : argFrom - 1, grepKind(word, gitSub));
      const addSearched = (abs) => {
        addFile(abs);
        searched.add(abs);
      };
      if (!sawDir && operands.length === 1 || pathless) {
        if (printed) operands.forEach(addSearched);
      } else {
        const only = sawDir || operands.length === 0 ? void 0 : new Set(operands);
        contentLineFiles(out, argBase === null ? [] : [argBase], [], only).forEach(addSearched);
      }
      continue;
    }
    const viewed = operands.length === 1 && !sawDir && !node.pipedOut && !node.redirectsOut && VIEW_COMMANDS.has(word) && (word !== "sed" || sedPrintsOnly(tokens, start) && sedPrintsLineRange(tokens, start));
    for (const abs of operands) {
      addFile(abs);
      if (kind === "lines") searched.add(abs);
      else shownOtherwise.add(abs);
      if (whole) wholeFiles.add(abs);
      if (viewed) viewedWhole.add(abs);
    }
    if (kind === "patch" && out && argBase !== null && (operands.length === 0 || sawDir)) {
      for (const abs of diffHeaderFiles(out, gitTop(argBase) ?? argBase, argBase)) {
        addFile(abs);
        shownOtherwise.add(abs);
      }
    }
  }
  const knownSlugsByRoot = /* @__PURE__ */ new Map();
  for (const [root, set] of slugsByRoot) knownSlugsByRoot.set(root, [...set]);
  const searchFiles = new Set([...searched].filter((abs) => !shownOtherwise.has(abs)));
  return { files, wholeFiles, searchFiles, viewedWhole, knownSlugsByRoot };
}

// src/hooks/powershell.ts
var GET_CONTENT = /* @__PURE__ */ new Set(["get-content", "gc", "cat", "type"]);
var SELECT_STRING = /* @__PURE__ */ new Set(["select-string", "sls"]);
var SET_LOCATION = /* @__PURE__ */ new Set(["set-location", "sl", "cd", "chdir"]);
var GET_CONTENT_PART = /* @__PURE__ */ new Set(["-totalcount", "-head", "-first", "-tail", "-last"]);
var SELECT_QUIET = /* @__PURE__ */ new Set(["-quiet", "-q"]);
function segments(command) {
  const out = [];
  let tokens = [];
  let current = "";
  let hasToken = false;
  let quote = null;
  const flushToken = () => {
    if (hasToken) tokens.push(current);
    current = "";
    hasToken = false;
  };
  const flushSegment = (pipedOut = false) => {
    flushToken();
    if (tokens.length > 0) out.push({ tokens, pipedOut });
    tokens = [];
  };
  for (let i = 0; i < command.length; i++) {
    const ch = command[i];
    if (quote === "'") {
      if (ch === "'" && command[i + 1] === "'") {
        current += "'";
        i++;
      } else if (ch === "'") quote = null;
      else current += ch;
      continue;
    }
    if (quote === '"') {
      if (ch === "`" && i + 1 < command.length) {
        current += command[++i];
      } else if (ch === '"') quote = null;
      else current += ch;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      hasToken = true;
    } else if (ch === ";" || ch === "|" || ch === "\n" || ch === "\r" || ch === "&" && command[i + 1] === "&") {
      const piped = ch === "|" && command[i + 1] !== "|";
      if (ch === "&" || ch === "|" && command[i + 1] === "|") i++;
      flushSegment(piped);
    } else if (ch === " " || ch === "	") {
      flushToken();
    } else {
      current += ch;
      hasToken = true;
    }
  }
  flushSegment();
  return out;
}
function showsPowerShellContent(tokens) {
  const cmd = tokens[0].toLowerCase().replace(/\.exe$/, "");
  if (GET_CONTENT.has(cmd)) return true;
  if (SELECT_STRING.has(cmd)) return !tokens.some((t) => SELECT_QUIET.has(t.toLowerCase().split(":")[0]));
  if (cmd === "git") return showsContent(tokens, 0);
  return false;
}
function parsePowerShellCommand(command, cwd, opts = {}) {
  const findRoot2 = opts.findRoot ?? findRoot;
  const files = [];
  const seenFiles = /* @__PURE__ */ new Set();
  const wholeFiles = /* @__PURE__ */ new Set();
  const slugsByRoot = /* @__PURE__ */ new Map();
  let base = cwd;
  for (const segment of segments(command)) {
    const { pipedOut } = segment;
    const tokens = segment.tokens[0] === "&" ? segment.tokens.slice(1) : segment.tokens;
    if (tokens.length === 0) continue;
    const cmd = tokens[0].toLowerCase();
    const argStart = chochinArgStart(tokens, 0);
    if (argStart !== -1) {
      const { targetDir, slugs } = extractChochinSlugs(tokens.slice(argStart), base);
      const root = slugs.length > 0 && targetDir ? findRoot2(targetDir) : null;
      if (root) {
        const set = slugsByRoot.get(root) ?? /* @__PURE__ */ new Set();
        slugs.forEach((s) => set.add(s));
        slugsByRoot.set(root, set);
      }
      continue;
    }
    if (SET_LOCATION.has(cmd)) {
      const target = tokens.slice(1).find((t) => !t.startsWith("-"));
      const abs = target && !target.startsWith("~") ? resolveFrom(base, target) : null;
      if (abs) {
        try {
          if (statSync7(abs).isDirectory()) base = abs;
        } catch {
        }
      }
      continue;
    }
    if (!showsPowerShellContent(tokens)) continue;
    const whole = GET_CONTENT.has(cmd) && !pipedOut && !tokens.some((t) => GET_CONTENT_PART.has(t.toLowerCase().split(":")[0]));
    for (let i = 1; i < tokens.length; i++) {
      const tok = tokens[i];
      if (/^\d?>>?$/.test(tok)) {
        i++;
        continue;
      }
      if (/^\d?>/.test(tok)) continue;
      const value = tok.startsWith("-") ? tok.includes(":") ? tok.slice(tok.indexOf(":") + 1) : "" : tok;
      for (const word of value.split(",")) {
        if (!word || word.includes("$")) continue;
        const abs = resolveFrom(base, word);
        if (!abs) continue;
        try {
          if (!statSync7(abs).isFile()) continue;
          if (whole) wholeFiles.add(abs);
          if (!seenFiles.has(abs)) {
            seenFiles.add(abs);
            files.push(abs);
          }
        } catch {
        }
      }
    }
  }
  const knownSlugsByRoot = /* @__PURE__ */ new Map();
  for (const [root, set] of slugsByRoot) knownSlugsByRoot.set(root, [...set]);
  return { files, wholeFiles, searchFiles: /* @__PURE__ */ new Set(), viewedWhole: /* @__PURE__ */ new Set(), knownSlugsByRoot };
}

// src/hooks/snapshot.ts
import { existsSync as existsSync9, lstatSync as lstatSync2, statSync as statSync8 } from "node:fs";
import { join as join13 } from "node:path";
var MAX_COMMAND_PATHS = 20;
var CLOCK_SLACK_MS = 20;
function fileTimes(root) {
  const times = /* @__PURE__ */ new Map();
  for (const rel of git(["ls-files", "-z", "--cached", "--others", "--exclude-standard"], root).split("\0")) {
    if (!rel || times.has(rel)) continue;
    try {
      const st = lstatSync2(join13(root, rel));
      if (!st.isDirectory()) times.set(rel, Math.max(st.mtimeMs, st.ctimeMs));
    } catch {
    }
  }
  return times;
}
function changedAtOrAfter(changed, since) {
  const from = since - CLOCK_SLACK_MS;
  if (changed >= from) return true;
  const unit = changed % 2e3 === 0 ? 2e3 : changed % 1e3 === 0 ? 1e3 : 0;
  return unit > 0 && changed >= Math.floor(from / unit) * unit;
}
function changedSince(root, since, times = fileTimes(root)) {
  return [...times].filter(([, changed]) => changedAtOrAfter(changed, since)).map(([rel]) => rel).sort();
}
function commandRoots(command, cwd) {
  const roots = /* @__PURE__ */ new Set();
  const dirs = /* @__PURE__ */ new Set();
  for (const raw of command.split(/[\s;|&()<>]+/)) {
    let word = raw.replace(/^['"]+|['"]+$/g, "");
    if (word.startsWith("-")) {
      const eq = word.indexOf("=");
      if (eq < 0) continue;
      word = word.slice(eq + 1);
    }
    if (!/[/\\]/.test(word) || word.includes("://")) continue;
    const abs = resolveFrom(cwd, word);
    const real = abs ? resolveRealPath(abs) : null;
    if (!real) continue;
    let dir;
    try {
      dir = existsSync9(real) && statSync8(real).isDirectory() ? real : existingDir(real);
    } catch {
      dir = existingDir(real);
    }
    if (!dir || dirs.has(dir)) continue;
    dirs.add(dir);
    const root = findRoot(dir);
    if (root) roots.add(root);
    if (dirs.size >= MAX_COMMAND_PATHS) break;
  }
  return [...roots];
}

// src/hooks/sources/adr.ts
var import_picomatch5 = __toESM(require_picomatch2(), 1);
import { closeSync as closeSync2, openSync as openSync2, readSync as readSync2 } from "node:fs";
import { join as join15 } from "node:path";

// src/records/breadth.ts
var import_picomatch4 = __toESM(require_picomatch2(), 1);
import { createHash as createHash3 } from "node:crypto";
import { mkdirSync as mkdirSync5, readFileSync as readFileSync6, renameSync as renameSync2, writeFileSync as writeFileSync4 } from "node:fs";
import { dirname as dirname6, join as join14 } from "node:path";
var memory = /* @__PURE__ */ new Map();
var trackedByHead = /* @__PURE__ */ new Map();
function cacheFile(root) {
  const dir = existingStateDir();
  if (!dir) return null;
  const id = createHash3("sha256").update(root).digest("hex").slice(0, 24);
  return join14(dir, "breadth", `${id}.json`);
}
function loadCache(root, head) {
  const inMemory = memory.get(root);
  if (inMemory?.head === head) return inMemory;
  const file = cacheFile(root);
  if (file) {
    try {
      const raw = JSON.parse(readFileSync6(file, "utf8"));
      if (raw.head === head && raw.counts && typeof raw.counts === "object") {
        const cache2 = { head, counts: raw.counts };
        memory.set(root, cache2);
        return cache2;
      }
    } catch {
    }
  }
  const fresh = { head, counts: {} };
  memory.set(root, fresh);
  return fresh;
}
function saveCache(root, cache2) {
  const file = cacheFile(root);
  if (!file) return;
  try {
    mkdirSync5(dirname6(file), { recursive: true, mode: 448 });
    const tmp = `${file}.${process.pid}.tmp`;
    writeFileSync4(tmp, JSON.stringify(cache2), { mode: 384 });
    renameSync2(tmp, file);
  } catch {
  }
}
function trackedFiles(root, head) {
  const key = `${root}\0${head}`;
  let files = trackedByHead.get(key);
  if (!files) {
    files = git(["-c", "core.quotepath=false", "ls-files", "-z"], root).split("\0").filter(Boolean);
    trackedByHead.set(key, files);
  }
  return files;
}
function scopeKey(scope) {
  return [...new Set(scope.map((g) => g.trim()).filter(Boolean))].sort().join("\n");
}
function scopeBreadths(root, scopes) {
  const head = resolveHead(root) ?? "unborn";
  const cache2 = loadCache(root, head);
  const out = /* @__PURE__ */ new Map();
  let dirty = false;
  for (const scope of scopes) {
    const key = scopeKey(scope);
    if (out.has(key)) continue;
    let count = cache2.counts[key];
    if (typeof count !== "number") {
      const matchers = key.split("\n").filter(Boolean).flatMap((glob) => {
        try {
          return [(0, import_picomatch4.default)(glob, { dot: true })];
        } catch {
          return [];
        }
      });
      count = matchers.length === 0 ? 0 : trackedFiles(root, head).filter((f) => matchers.some((m) => m(f))).length;
      cache2.counts[key] = count;
      dirty = true;
    }
    out.set(key, count);
  }
  if (dirty) saveCache(root, cache2);
  return out;
}
function breadthOf(breadths, scope) {
  return breadths.get(scopeKey(scope)) ?? 0;
}

// src/records/format.ts
function formatLine(r) {
  const s = r.summary;
  return `${r.slug}  [${r.status}]  ${r.title}${s ? ` \u2014 ${s}` : ""}`;
}
function formatBriefingLine(r) {
  const s = r.briefingSummary;
  return `${r.slug}  [${r.status}]  ${r.title}${s ? ` \u2014 ${s}` : ""}`;
}
function formatStaleTarget(record) {
  const next = record.supersededBy;
  return record.status === "superseded" && next ? `superseded by ${next}` : record.status;
}
function formatMarkdown(changed, { applicable, stale }, linkBase) {
  const name = (r) => linkBase ? `[${r.title}](${linkBase}${r.file})` : `\`${r.slug}\` ${r.title}`;
  const inChanged = new Set(changed.map((c) => c.record.slug));
  const rest = applicable.filter((a) => !inChanged.has(a.record.slug));
  const lines = [];
  if (changed.length > 0) {
    lines.push("**Records this PR adds or changes** \u2014 merging accepts them.", "");
    for (const { record, change } of changed) {
      const next = record.supersededBy;
      const by = change === "superseded" && next ? ` by \`${next}\`` : "";
      const s = record.summary;
      lines.push(`- **${change}**${by} \xB7 ${name(record)} \`${record.status}\`${s ? ` \u2014 ${s}` : ""}`);
    }
  }
  if (rest.length > 0) {
    if (lines.length > 0) lines.push("");
    lines.push("**Records that apply to the changed files**", "");
    for (const { record, reasons } of rest) {
      const open = record.status === "undecided" ? " **Open question \u2014 don't settle it in this PR.**" : "";
      const s = record.summary;
      lines.push(`- ${name(record)} \`${record.status}\`${open}${s ? ` \u2014 ${s}` : ""}`);
      lines.push(
        `  <sub>matched by ${reasons.map((r) => r.replace(/^(scope|marker) (.*)$/, "$1 `$2`")).join(" \xB7 ")}</sub>`
      );
    }
  }
  if (stale.length > 0) {
    if (lines.length > 0) lines.push("");
    lines.push("**Stale markers** \u2014 their record is superseded or deprecated.", "");
    for (const { marker, record } of stale) {
      const next = record.supersededBy;
      const where = record.status === "superseded" && next ? `superseded by \`${next}\`` : record.status;
      lines.push(`- \`${marker.file}:${marker.line}\` \u2192 \`${marker.slug}\` (${where})`);
    }
  }
  return lines;
}
function formatApplicable({ applicable, stale }) {
  const lines = [];
  for (const { record, reasons } of applicable) {
    lines.push(formatLine(record));
    for (const reason of reasons) lines.push(`    ${reason}`);
  }
  if (stale.length > 0) {
    if (lines.length > 0) lines.push("");
    lines.push("Stale markers (their record is superseded or deprecated):");
    for (const { marker, record } of stale) {
      lines.push(`  ${marker.file}:${marker.line}  ${marker.slug} (${formatStaleTarget(record)})`);
    }
  }
  if (lines.length === 0) lines.push("No ADRs apply.");
  return lines;
}

// src/hooks/sources/adr.ts
var KEYWORD_SCAN_BYTES = 200 * 1024;
function recordKey(root, slug) {
  return seen(root, slug);
}
var GUIDANCE_KEYS = {
  accepted: seen("", "guidance:accepted"),
  undecided: seen("", "guidance:undecided")
};
function listedKey(root, slug) {
  return seen(root, `listed:${slug}`);
}
function staleKey(root, marker) {
  return seen(root, `stale:${marker.file}:${marker.slug}`);
}
var isMarkerMatch = (a) => a.reasons.some((r) => r.startsWith("marker "));
function scopeMatchers(scope) {
  return scope.flatMap((g) => {
    try {
      return [(0, import_picomatch5.default)(g, { dot: true })];
    } catch {
      return [];
    }
  });
}
function headText(root, rel) {
  let fd = null;
  try {
    fd = openSync2(join15(root, rel), "r");
    const buf = Buffer.alloc(KEYWORD_SCAN_BYTES);
    const n = readSync2(fd, buf, 0, KEYWORD_SCAN_BYTES, 0);
    return buf.subarray(0, n).toString("utf8");
  } catch {
    return "";
  } finally {
    if (fd !== null) closeSync2(fd);
  }
}
function specificFirst(root, applicable, mode, files) {
  const scoped = applicable.filter((a) => !isMarkerMatch(a));
  if (scoped.length === 0) return [...applicable];
  let breadths;
  try {
    breadths = scopeBreadths(root, scoped.map((a) => a.record.scope));
  } catch {
    return [...applicable];
  }
  const breadth = (a) => breadthOf(breadths, a.record.scope);
  const tier = (a) => isMarkerMatch(a) ? 0 : a.record.status === "undecided" ? 1 : 2;
  const ordered = [...applicable].sort((a, b) => {
    const t = tier(a) - tier(b);
    if (t !== 0) return t;
    return tier(a) === 0 ? 0 : breadth(a) - breadth(b);
  });
  if (mode !== "read") return ordered;
  let broadFiles = BRIEFING_DEFAULTS.broadFiles;
  let broadOnRead = BRIEFING_DEFAULTS.broadOnRead;
  try {
    const cfg = readConfig(root).config.briefing;
    broadFiles = cfg.broadFiles;
    broadOnRead = cfg.broadOnRead;
  } catch {
  }
  if (broadOnRead === "all") return ordered;
  const broad = ordered.filter((a) => tier(a) >= 1 && breadth(a) > broadFiles);
  if (broad.length === 0) return ordered;
  if (broadOnRead === "skip") {
    const dropped2 = new Set(broad);
    return ordered.filter((a) => !dropped2.has(a));
  }
  let vocab = null;
  try {
    vocab = Vocabulary.load(root);
  } catch {
    vocab = null;
  }
  const texts = /* @__PURE__ */ new Map();
  const text = (rel) => {
    let t = texts.get(rel);
    if (t === void 0) {
      const raw = headText(root, rel);
      t = { lower: raw.toLowerCase(), stems: buildStemSet(raw) };
      texts.set(rel, t);
    }
    return t;
  };
  const dropped = /* @__PURE__ */ new Set();
  for (const a of broad) {
    const keywords = a.record.tags.flatMap((t) => vocab?.tags.get(t)?.keywords ?? []);
    const matchers = scopeMatchers(a.record.scope);
    const inScope = files.filter((f) => matchers.some((m) => m(f)));
    const mentions = (f) => {
      const t = text(f);
      return keywords.some((kw) => matchesTerm(t.lower, t.stems, kw));
    };
    if (!inScope.some(mentions)) dropped.add(a);
  }
  return ordered.filter((a) => !dropped.has(a));
}
var AdrBriefingSource = class {
  id = "adr";
  appliesOn = ["read", "edit"];
  collect(input) {
    if (input.adrFiles.length === 0) return { items: [], silentShownKeys: [] };
    const records = new RecordRepository(input.root).loadAll();
    const nameFiles = input.mode === "read" || input.adrFiles.length > 1;
    const { applicable, stale } = applicableTo(input.root, records, input.adrFiles, { nameFiles });
    const unseen2 = applicable.filter((a) => !input.shown.has(recordKey(input.root, a.record.slug)));
    const items = [];
    const searchOnly = new Set(input.mode === "read" && input.ctx.searchNamesOnly ? input.searchFiles ?? [] : []);
    const otherFiles = input.adrFiles.filter((f) => !searchOnly.has(f));
    for (const applicable2 of specificFirst(input.root, unseen2, input.mode, input.adrFiles)) {
      const { record, reasons } = applicable2;
      const key = recordKey(input.root, record.slug);
      if (searchOnly.size > 0 && !isMarkerMatch(applicable2) && !otherFiles.some((f) => scopeMatchers(record.scope).some((m) => m(f)))) {
        const listed = listedKey(input.root, record.slug);
        if (input.shown.has(listed)) continue;
        items.push({
          sourceId: this.id,
          keys: [listed],
          data: { entry: "listed", line: `  ${record.slug}  [${record.status}]  ${record.title}`, record: key }
        });
        continue;
      }
      const guidance2 = record.status === "accepted" || record.status === "undecided" ? [GUIDANCE_KEYS[record.status]] : [];
      items.push({
        sourceId: this.id,
        keys: [key],
        ...guidance2.length > 0 ? { marks: guidance2 } : {},
        data: {
          entry: "adr",
          line: `  ${formatBriefingLine(record)}  (${reasons.join("; ")})`,
          status: record.status
        }
      });
    }
    for (const { marker, record } of stale) {
      const key = staleKey(input.root, marker);
      if (input.shown.has(key)) continue;
      items.push({
        sourceId: this.id,
        keys: [key],
        data: {
          entry: "stale",
          line: `  stale marker ${marker.file}:${marker.line} names ${marker.slug} (${formatStaleTarget(record)}); migrate it while you're here`
        }
      });
    }
    return { items, silentShownKeys: [] };
  }
  render(items, ctx, opts = {}) {
    const adrItems = [];
    const staleLines = [];
    const listedLines = [];
    const toldWhole = /* @__PURE__ */ new Set([
      ...opts.shown ?? [],
      ...items.filter((i) => i.data.entry === "adr").flatMap((i) => i.keys)
    ]);
    for (const item of items) {
      const line = typeof item.data.line === "string" ? item.data.line : null;
      if (!line) continue;
      if (item.data.entry === "adr") {
        adrItems.push({ line, status: typeof item.data.status === "string" ? item.data.status : "unknown" });
      } else if (item.data.entry === "stale") {
        staleLines.push(line);
      } else if (item.data.entry === "listed") {
        if (typeof item.data.record !== "string" || !toldWhole.has(item.data.record)) listedLines.push(line);
      }
    }
    if (adrItems.length === 0 && staleLines.length === 0 && listedLines.length === 0) return null;
    const out = [];
    const fullRecord = `open \`<slug>.md\` or run \`${ctx.cliCmd} show <slug>\` only if you need the full record`;
    if (opts.mode === "edit") {
      out.push(
        `Edit paused once: read the records that apply to ${opts.rel || "this file"} (${fullRecord}), then send the edit again, changed if it needs to be. These won't pause an edit again this session (\`${ctx.cliCmd} for <path>\` lists them).`
      );
    } else if (adrItems.length > 0 || staleLines.length > 0) {
      const what = opts.earlier ? "files read earlier" : "what you just read";
      out.push(`Records that apply to ${what} (told once; ${fullRecord}):`);
    }
    for (const item of adrItems) out.push(item.line);
    for (const line of staleLines) out.push(line);
    if (listedLines.length > 0) {
      const what = opts.earlier ? "a search printed lines of earlier" : "your search printed lines of";
      out.push(
        `Records that apply to the files ${what}, named only (reading a file whole briefs it, and the first edit under it pauses with it; \`${ctx.cliCmd} show <slug>\` if needed):`,
        ...listedLines
      );
    }
    const told = opts.shown ?? /* @__PURE__ */ new Set();
    if (adrItems.some((i) => i.status === "accepted") && !told.has(GUIDANCE_KEYS.accepted)) {
      out.push(
        `Follow the accepted records. If the change would contradict one, stop and ask; changing it means superseding it (${ctx.skillName} skill).`
      );
    }
    if (adrItems.some((i) => i.status === "undecided") && !told.has(GUIDANCE_KEYS.undecided)) {
      out.push(
        `An undecided record is an open question. A change that builds one of its options settles it, even when the request names only the outcome: stop before writing code and ask. Deciding it is \`${ctx.cliCmd} resolve\` (${ctx.skillName} skill).`
      );
    }
    return out.join("\n");
  }
};

// src/hooks/rules.ts
var import_picomatch6 = __toESM(require_picomatch2(), 1);
import { createHash as createHash4 } from "node:crypto";
import { readdirSync as readdirSync5, realpathSync as realpathSync4 } from "node:fs";
import { join as join16 } from "node:path";
var RULES_SOURCE_ID = "rules";
var CLAUDE_RULES_DIR = ".claude/rules";
var AGENTS_RULES_DIR = ".agents/rules";
var RULE_DIRS = [CLAUDE_RULES_DIR, AGENTS_RULES_DIR];
var TITLE_MAX = 120;
function ruleTitle(body, fm) {
  const heading = /^#{1,6}\s+(.+?)\s*#*\s*$/m.exec(body)?.[1];
  const description = typeof fm.description === "string" ? fm.description : "";
  const title = (heading ?? description).trim().replace(/\s+/g, " ");
  return title.length > TITLE_MAX ? `${title.slice(0, TITLE_MAX - 1)}\u2026` : title;
}
function splitGlobs(raw) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === "{") depth++;
    else if (ch === "}" && depth > 0) depth--;
    else if (ch === "," && depth === 0) {
      parts.push(raw.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(raw.slice(start));
  return parts.map((s) => s.trim()).filter(Boolean);
}
function extractGlobs(dir, fm) {
  if (dir === CLAUDE_RULES_DIR) {
    const raw = fm.paths;
    if (typeof raw === "string") return splitGlobs(raw);
    if (!Array.isArray(raw)) return [];
    return raw.filter((p) => typeof p === "string").map((p) => p.trim()).filter(Boolean);
  }
  if (dir === AGENTS_RULES_DIR) {
    if (fm.trigger !== "glob") return [];
    const raw = fm.globs ?? fm.glob;
    if (typeof raw === "string") return splitGlobs(raw);
    if (Array.isArray(raw)) {
      return raw.filter((p) => typeof p === "string").flatMap((p) => splitGlobs(p));
    }
    return [];
  }
  return [];
}
function ruleMatcher(dir, globs) {
  const compiled = globs.flatMap((raw) => {
    const negated = raw.startsWith("!") && !raw.startsWith("!(");
    const pattern = negated ? raw.slice(1) : raw;
    if (!pattern) return [];
    const anchored = pattern.startsWith("/");
    const winAbs = /^[A-Za-z]:\//.test(pattern);
    const match = (0, import_picomatch6.default)(pattern, {
      dot: true,
      basename: dir === CLAUDE_RULES_DIR && !pattern.includes("/"),
      nonegate: true
    });
    return [{ negated, anchored, winAbs, match }];
  });
  return (root, rel) => {
    const rooted = `/${rel}`;
    const posixAbs = toPosix(join16(root, rel));
    let matched = false;
    for (const rule of compiled) {
      const hit = rule.anchored ? rule.match(rooted) || rule.match(posixAbs) : rule.winAbs ? rule.match(posixAbs) : rule.match(rel);
      if (hit) matched = !rule.negated;
    }
    return matched;
  };
}
function walkMarkdownFiles(dir, prefix = "") {
  const out = [];
  try {
    for (const entry of readdirSync5(dir, { withFileTypes: true })) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        out.push(...walkMarkdownFiles(join16(dir, entry.name), rel));
      } else if ((entry.isFile() || entry.isSymbolicLink()) && entry.name.endsWith(".md")) {
        out.push(rel);
      }
    }
  } catch {
    return out;
  }
  return out;
}
function loadScopedRules(root) {
  const rules = [];
  for (const dir of RULE_DIRS) {
    const baseDir = join16(root, dir);
    const files = walkMarkdownFiles(baseDir).sort();
    for (const file of files) {
      try {
        const abs = join16(baseDir, file);
        const text = readTextFile(abs);
        if (text === null) continue;
        const { frontmatterRaw, body: rawBody, doc, data } = parseFrontmatter(text);
        if (frontmatterRaw === null || !doc || doc.errors.length > 0) continue;
        const globs = extractGlobs(dir, data);
        if (globs.length === 0) continue;
        const body = rawBody.trim();
        if (!body) continue;
        const isMatch = ruleMatcher(dir, globs);
        const bodyHash = createHash4("sha256").update(body).digest("hex").slice(0, 16);
        const realPath = realpathSync4.native(abs);
        rules.push({
          root,
          dir,
          path: `${dir}/${file}`,
          realPath,
          body,
          title: ruleTitle(body, data),
          bodyHash,
          isMatch
        });
      } catch {
      }
    }
  }
  return rules;
}
function ruleKey(rule) {
  return seen(rule.root, `rule:${rule.bodyHash}`);
}
function ruleRealpathKey(rule) {
  return seen(rule.root, `rulepath:${rule.realPath}`);
}
function nativeKeys(rule) {
  return [seen(rule.root, `rulenative:${rule.bodyHash}`), seen(rule.root, `rulenativepath:${rule.realPath}`)];
}
function isNativeRuleKey(key) {
  const k = key.slice(key.indexOf("\0") + 1);
  return k.startsWith("rulenative:") || k.startsWith("rulenativepath:");
}
function ruleBriefKey(rule) {
  return seen(rule.root, `rulebrief:${rule.bodyHash}`);
}
function matchScopedRules(root, rels, opts = {}) {
  if (rels.length === 0) return { items: [], silentShownKeys: [] };
  const seenSet = new Set(opts.shown ?? []);
  const nativeDirs = new Set(opts.nativeRuleDirs ?? []);
  const nativeFor = opts.nativeFor ?? rels;
  const matching = loadScopedRules(root).filter((rule) => rels.some((rel) => rule.isMatch(root, rel)));
  const native = (rule) => nativeDirs.has(rule.dir) && nativeFor.some((rel) => rule.isMatch(root, rel));
  const silentShownKeys = [];
  for (const rule of matching) {
    if (!native(rule)) continue;
    for (const key of nativeKeys(rule)) {
      if (seenSet.has(key)) continue;
      seenSet.add(key);
      silentShownKeys.push(key);
    }
  }
  const items = [];
  for (const rule of matching) {
    if (native(rule)) continue;
    const bk = ruleKey(rule);
    const pk = ruleRealpathKey(rule);
    const ck = ruleBriefKey(rule);
    if ([bk, pk, ...nativeKeys(rule)].some((k) => seenSet.has(k))) continue;
    if (opts.brief) {
      if (seenSet.has(ck)) continue;
      seenSet.add(ck);
      items.push({ sourceId: RULES_SOURCE_ID, keys: [ck], data: { file: rule.path, title: rule.title, brief: true } });
      continue;
    }
    seenSet.add(bk);
    seenSet.add(pk);
    items.push({
      sourceId: RULES_SOURCE_ID,
      keys: [bk, pk],
      marks: [ck],
      data: { file: rule.path, title: rule.title, body: rule.body }
    });
  }
  return { items, silentShownKeys };
}

// src/hooks/sources/rules.ts
var OVERSIZED_NOTE = "(Too long to brief here: read this rule file.)";
var PARTIAL_NOTE = "(read this rule file before changing what it covers)";
var ScopedRuleBriefingSource = class {
  id = RULES_SOURCE_ID;
  appliesOn = ["read"];
  collect(input) {
    if (input.files.length === 0) return { items: [], silentShownKeys: [] };
    const viewed = input.ctx.nativeRulesOnShellView ? input.viewedWhole ?? [] : [];
    const matched = matchScopedRules(input.root, input.files, {
      shown: input.shown,
      nativeRuleDirs: !input.partial || viewed.length > 0 ? input.ctx.nativeRuleDirs : [],
      ...input.partial ? { nativeFor: viewed } : {},
      brief: input.partial === true
    });
    return { items: matched.items, silentShownKeys: matched.silentShownKeys };
  }
  /** Rules the harness loaded itself stay marked after a compaction, though Claude Code re-attaches only those for the files the compaction names. */
  keepsAfterCompaction(key) {
    return isNativeRuleKey(key);
  }
  render(items, _ctx, opts = {}) {
    const out = [];
    const whole = new Set(items.filter((i) => i.data.brief !== true).map((i) => i.data.file));
    for (const item of items) {
      const { file, title, body } = item.data;
      if (typeof file !== "string") continue;
      if (item.data.brief === true && whole.has(file)) continue;
      const named = typeof title === "string" && title ? `--- ${file}: ${title}` : `--- ${file}`;
      if (item.data.brief === true) out.push(`${named} ${PARTIAL_NOTE}`);
      else if (item.data.oversized === true) out.push(named, OVERSIZED_NOTE);
      else if (typeof body === "string") out.push(`--- ${file}`, body);
    }
    if (out.length === 0) return null;
    const what = opts.earlier ? "files read earlier" : "what you just read";
    return [`Rules that apply to ${what} (each is told once):`, ...out].join("\n");
  }
  /** A rule too long for one briefing: its path and title, and a request to read the file, instead of its body. */
  compact(item) {
    if (typeof item.data.file !== "string") return item;
    const title = typeof item.data.title === "string" ? item.data.title : "";
    return { ...item, data: { file: item.data.file, title, oversized: true } };
  }
};

// src/hooks/workspace.ts
import { existsSync as existsSync10, realpathSync as realpathSync5 } from "node:fs";
import { join as join17, relative as relative4 } from "node:path";
function isChochinRoot(path) {
  if (!existsSync10(join17(path, CONFIG_FILE))) return false;
  const root = findRoot(path);
  return root !== null && relative4(realpathSync5.native(path), root) === "";
}
function canonicalDirs(dirs) {
  const out = [];
  const seenDirs = /* @__PURE__ */ new Set();
  for (const dir of dirs) {
    if (!dir) continue;
    try {
      const real = realpathSync5.native(dir);
      if (!seenDirs.has(real)) {
        seenDirs.add(real);
        out.push(real);
      }
    } catch {
    }
  }
  return out;
}
function locateRepos(workspaceDirs) {
  const dirs = canonicalDirs(workspaceDirs);
  const found = [];
  const seenRoots = /* @__PURE__ */ new Set();
  for (const dir of dirs) {
    const root = findRoot(dir);
    if (root && !seenRoots.has(root)) {
      seenRoots.add(root);
      found.push({ root, label: null, isHome: true });
    }
    const below = reposUnder(dir, 2, isChochinRoot).sort();
    for (const path of below) {
      const subRoot = realpathSync5.native(path);
      if (seenRoots.has(subRoot)) continue;
      seenRoots.add(subRoot);
      const rel = toPosix(relative4(dir, path));
      found.push({ root: subRoot, label: dirs.length > 1 ? subRoot : rel, isHome: false });
    }
  }
  const homeCount = found.filter((r) => r.isHome).length;
  return found.map(({ root, label, isHome }) => ({
    root,
    label: isHome ? homeCount > 1 ? root : null : label
  }));
}

// src/hooks/engine.ts
var NOTES_SOURCE_ID = "chochin-notes";
var SHELL_SOURCE_ID = "chochin-shell";
var MAX_SNAPSHOTS = 16;
var BACKGROUND_TTL_MS = 24 * 60 * 60 * 1e3;
var MAX_BACKGROUND = 32;
var MAX_LISTED_FILES = 10;
var NoteSource = class {
  id = NOTES_SOURCE_ID;
  appliesOn = [];
  collect() {
    return { items: [], silentShownKeys: [] };
  }
  /**
   * A reminder names only the records not yet named for this agent (`opts.shown`) or by an earlier note in the same
   * output, and counts the others; one left with none to name renders nothing.
   */
  render(items, _ctx, opts = {}) {
    const told = new Set(opts.shown ?? []);
    const lines = [];
    for (const item of items) {
      const { rel, names, line } = item.data;
      if (typeof line === "string") {
        lines.push(line);
        continue;
      }
      if (typeof rel !== "string" || !Array.isArray(names)) continue;
      const all = names.filter(
        (n) => n !== null && typeof n === "object" && typeof n.mark === "string" && typeof n.name === "string"
      );
      const fresh = all.filter((n) => !told.has(n.mark));
      all.forEach((n) => told.add(n.mark));
      if (fresh.length === 0) continue;
      const earlier = all.length - fresh.length;
      const more = earlier > 0 ? ` (+${earlier} named earlier)` : "";
      lines.push(`${rel}: records in force: ${fresh.map((n) => n.name).join(", ")}${more}.`);
    }
    return lines.length > 0 ? lines.join("\n") : null;
  }
};
function namedKey(root, slug) {
  return seen(root, `named:${slug}`);
}
function reminderNote(key, rel, names) {
  return {
    sourceId: NOTES_SOURCE_ID,
    keys: [key],
    marks: names.map((n) => n.mark),
    data: { rel, names: names.map((n) => ({ mark: n.mark, name: n.name })) }
  };
}
function massChangeNote(byRoot, id, line) {
  const [root] = byRoot.keys();
  return { sourceId: NOTES_SOURCE_ID, keys: [seen(root, `mass:${id}`)], data: { line } };
}
function asItem(raw) {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw;
  if (typeof obj.sourceId !== "string") return null;
  if (!Array.isArray(obj.keys) || !obj.keys.every((k) => typeof k === "string")) return null;
  if (obj.data === null || typeof obj.data !== "object" || Array.isArray(obj.data)) return null;
  const marks = Array.isArray(obj.marks) ? obj.marks.filter((k) => typeof k === "string") : [];
  return {
    sourceId: obj.sourceId,
    keys: obj.keys,
    ...marks.length > 0 ? { marks } : {},
    data: obj.data
  };
}
function shellChange(item, label, { background = false, blocking = false } = {}) {
  return {
    sourceId: SHELL_SOURCE_ID,
    keys: item.keys,
    ...item.marks ? { marks: item.marks } : {},
    data: {
      label,
      ...background ? { background: true } : {},
      ...blocking ? { blocking: true } : {},
      item: { sourceId: item.sourceId, keys: [...item.keys], ...item.marks ? { marks: [...item.marks] } : {}, data: item.data }
    }
  };
}
var ShellChangeSource = class {
  id = SHELL_SOURCE_ID;
  appliesOn = [];
  editSources;
  constructor(editSources) {
    this.editSources = editSources;
  }
  collect() {
    return { items: [], silentShownKeys: [] };
  }
  render(items, ctx, opts = {}) {
    const byLabel = /* @__PURE__ */ new Map();
    for (const item of items) {
      const inner = asItem(item.data.item);
      if (!inner) continue;
      const label = typeof item.data.label === "string" ? item.data.label : "files";
      const background = item.data.background === true;
      const blocking = item.data.blocking === true;
      const key = `${background ? "bg" : "fg"}${blocking ? "!" : ""}\0${label}`;
      const group = byLabel.get(key) ?? { label, background, blocking, inner: [] };
      group.inner.push(inner);
      byLabel.set(key, group);
    }
    const told = new Set(opts.shown ?? []);
    const parts = [];
    for (const { label, background, blocking, inner } of byLabel.values()) {
      const text = renderShellChange(inner, this.editSources, ctx, label, { background, blocking, shown: told });
      if (text === null) continue;
      parts.push(text);
      for (const item of inner) item.marks?.forEach((k) => told.add(k));
    }
    return parts.length > 0 ? parts.join("\n") : null;
  }
};
function writeKey(root, rel) {
  return seen(root, `write:${rel}`);
}
function markShown(state, keys) {
  if (keys.length === 0) return;
  const shown = new Set(state.shown);
  if (keys.every((k) => shown.has(k))) return;
  for (const k of keys) shown.add(k);
  state.shown = [...shown];
}
function takeSnapshot(state, id) {
  const snap = state.shell?.[id];
  if (!snap) return null;
  const { [id]: _taken, ...rest } = state.shell ?? {};
  if (Object.keys(rest).length > 0) state.shell = rest;
  else delete state.shell;
  return snap;
}
function compareRoots(snapshots) {
  const since = /* @__PURE__ */ new Map();
  for (const { at, roots } of snapshots) {
    for (const root of roots) since.set(root, Math.min(since.get(root) ?? at, at));
  }
  const byRoot = /* @__PURE__ */ new Map();
  for (const [root, at] of since) {
    try {
      const changed = changedSince(root, at, fileTimes(root));
      if (changed.length > 0) byRoot.set(root, changed);
    } catch {
    }
  }
  return byRoot;
}
function massChange(byRoot, ctx) {
  let count = 0;
  let limit = Number.POSITIVE_INFINITY;
  for (const [root, rels] of byRoot) {
    count += rels.length;
    let own = BRIEFING_DEFAULTS.massChange;
    try {
      own = readConfig(root).config.briefing.massChange;
    } catch {
    }
    limit = Math.min(limit, own);
  }
  if (count <= limit) return null;
  return `${count} files changed while your command ran, probably another session; \`${ctx.cliCmd} for <path>\` if any are yours.`;
}
function listLabel(rels) {
  if (rels.length <= MAX_LISTED_FILES) return rels.join(", ");
  return `${rels.slice(0, MAX_LISTED_FILES).join(", ")} and ${rels.length - MAX_LISTED_FILES} more`;
}
function cliAlias(ctx) {
  if (ctx.cliOnPath) return [];
  return [
    `\`chochin\` is not a command in this shell: wherever chochin's output or the ${ctx.skillName} skill says \`chochin <args>\`, run \`${ctx.cliCmd} <args>\`.`
  ];
}
function safeRecordsDir(root) {
  try {
    return readConfig(root).config.records;
  } catch {
    return DEFAULT_RECORDS;
  }
}
var HookEngine = class {
  store;
  sources;
  stopChecks;
  constructor(store, sources, stopChecks) {
    this.store = store;
    const editSources = sources.filter((s) => s.appliesOn.includes("edit"));
    this.sources = [...sources, new ShellChangeSource(editSources), new NoteSource()];
    this.stopChecks = stopChecks;
  }
  /**
   * Renders `items` through every source for the agent whose state is `state`; `earlier` when they are an inline
   * harness's queue, told after an unrelated call.
   */
  renderAll(items, ctx, state, earlier = false) {
    return renderBriefing(items, this.sources, ctx, { shown: new Set(state.shown), ...earlier ? { earlier } : {} });
  }
  /** Flushes the agent's queue under `budget`, without taking the lock when the queue is empty. */
  flushQueued(scope, ctx, budget) {
    if (this.store.read(scope.agentKey).pending.length === 0) return null;
    return this.store.update(scope.agentKey, (state) => flush(state, this.sources, ctx, budget));
  }
  /**
   * Inline delivery of `items` behind the agent's queue under one `budget`: queued items first (they waited longest),
   * keeping room for at least the first of `items`, then `items`. Marks only what is rendered; the rest stay queued.
   */
  queuedThen(state, items, ctx, budget) {
    const render = (xs) => this.renderAll(xs, ctx, state);
    const fresh = unseen(items, new Set(state.shown));
    const first = fitItems(fresh.slice(0, 1), this.sources, render, budget.total, budget.total);
    const queued = flush(state, this.sources, ctx, budget, first.text ? first.text.length + 1 : 0);
    const own = deliver(state, fresh, this.sources, render, budget);
    return [queued, own].filter(Boolean).join("\n") || null;
  }
  /**
   * The pre-edit pause under one budget: queued items first (they waited longest), then the pause's records, keeping
   * room for at least the first of those. Queued copies of the pause's records give way to the pause. Marks shown
   * only what is rendered; the pause's leftovers are queued. Returns null, marking nothing, if no pause item renders.
   */
  pause(state, items, editSources, ctx, rel) {
    const budget = new Budget(ctx.budget);
    const keys = new Set(items.flatMap((i) => i.keys));
    const told = new Set(state.shown);
    const renderPause = (xs) => renderBriefing(xs, editSources, ctx, { mode: "edit", rel, shown: told });
    const queue = unseen(
      state.pending.filter((p) => !supersededBy(p, keys)),
      new Set(state.shown)
    );
    const first = fitItems(items.slice(0, 1), editSources, renderPause, budget.total, budget.total);
    const queued = fitItems(
      queue,
      this.sources,
      (xs) => this.renderAll(xs, ctx, state, ctx.delivery === "inline"),
      budget.remaining - ((first.text?.length ?? 0) + 1),
      budget.total
    );
    budget.spend(queued.text);
    for (const item of queued.items) item.marks?.forEach((k) => told.add(k));
    const paused = fitItems(items, editSources, renderPause, budget.remaining, budget.total);
    if (paused.items.length === 0 || paused.text === null) return null;
    state.pending = state.pending.filter((p) => !supersededBy(p, keys));
    settle(state, [...queued.items, ...paused.items], paused.rest);
    return [queued.text, paused.text].filter(Boolean).join("\n");
  }
  /**
   * First-write reminders for files not yet reminded (or paused on) for this agent: one note per file naming the
   * records in force not yet named in a reminder for this agent (nor by an earlier note of this call), and silent keys
   * for files with none left. At most MAX_LISTED_FILES notes; the rest wait for a later write. A file with a record or
   * stale marker among `told` (a shell-change message's unseen items) gets no note: its write key is in `held`, to mark
   * once that message is told.
   */
  reminders(byRoot, shown, told = /* @__PURE__ */ new Set()) {
    const items = [];
    const silent = [];
    const held = [];
    const named = /* @__PURE__ */ new Set();
    for (const [root, rels] of byRoot) {
      const fresh = rels.filter((rel) => !shown.has(writeKey(root, rel)));
      if (fresh.length === 0) continue;
      let records;
      try {
        records = new RecordRepository(root).loadAll();
      } catch {
        continue;
      }
      for (const rel of fresh) {
        if (items.length >= MAX_LISTED_FILES) break;
        let names;
        try {
          const { applicable, stale } = applicableTo(root, records, [rel]);
          const keys = [
            ...applicable.map(({ record }) => recordKey(root, record.slug)),
            ...stale.map(({ marker }) => staleKey(root, marker))
          ];
          if (keys.some((k) => told.has(k))) {
            held.push(writeKey(root, rel));
            continue;
          }
          names = applicable.map(({ record }) => ({
            mark: namedKey(root, record.slug),
            name: record.status === "undecided" ? `${record.slug} (${record.title}; undecided)` : `${record.slug} (${record.title})`
          }));
        } catch {
          continue;
        }
        const fresh2 = names.filter((n) => !shown.has(n.mark) && !named.has(n.mark));
        if (fresh2.length === 0) silent.push(writeKey(root, rel));
        else {
          fresh2.forEach((n) => named.add(n.mark));
          items.push(reminderNote(writeKey(root, rel), rel, names));
        }
      }
    }
    return { items, silent, held };
  }
  /** Collects edit-mode items (records, stale markers) for `byRoot` against `shown`, isolating failures. */
  editItems(byRoot, shown, ctx) {
    const editSources = this.sources.filter((s) => s.appliesOn.includes("edit"));
    const items = [];
    for (const [root, rels] of byRoot) {
      for (const source of editSources) {
        try {
          items.push(
            ...source.collect({ mode: "edit", root, files: rels, adrFiles: rels, shown, isShell: false, ctx }).items
          );
        } catch {
        }
      }
    }
    return items;
  }
  /**
   * SessionStart handler: resets agent state on compaction, locates opted-in repos, and formats orientation.
   */
  onSessionStart({ scope, workspaceDirs, isCompact = false }, ctx) {
    if (isCompact) this.store.clearAgent(scope.agentKey, (key) => this.sources.some((s) => s.keepsAfterCompaction?.(key)));
    const repos = locateRepos(workspaceDirs);
    if (repos.length === 0) return null;
    const listed = (labelled) => labelled.map(({ root, label }) => `  ${label}: records in ${safeRecordsDir(root)}/`);
    const inOne = `Proceed normally with the user's task \u2014 hooks automatically brief you on applicable ADRs and scoped rules as you read or edit files; do not list or pre-read all records up front. Only query proactively with \`${ctx.cliCmd} -C <repo> search <topic>\` before introducing a new mechanism or pattern outside files you have opened (an accepted record means follow it; an undecided record is an open question \u2014 never treat it as settled). Recording, superseding, resolving, or deprecating ADRs goes through the ${ctx.skillName} skill.`;
    if (repos[0].label === null) {
      const { root } = repos[0];
      const below = repos.slice(1);
      return [
        `This repo keeps its architecture decisions as records in ${safeRecordsDir(root)}/ (chochin). Proceed normally with the user's task \u2014 hooks automatically brief you on applicable ADRs and scoped rules as you read or edit files; do not list or pre-read all records up front.`,
        `Only query proactively with \`${ctx.cliCmd} search <topic>\` before introducing a new mechanism or pattern outside files you have opened (an accepted record means follow it; an undecided record is an open question \u2014 never treat it as settled). Recording, superseding, resolving, or deprecating ADRs goes through the ${ctx.skillName} skill.`,
        ...below.length === 0 ? [] : ["The repos below it keep their own records, for their own files (chochin):", ...listed(below), inOne],
        `Targeted read commands (\`${ctx.cliCmd} help\` lists every command):`,
        ...readCommands(ctx.cliCmd),
        ...cliAlias(ctx)
      ].join("\n");
    }
    return [
      "These repos keep their architecture decisions as records (chochin). Applicable records and path-scoped rules are briefed automatically as you read or edit files:",
      ...listed(repos),
      inOne,
      `Targeted read commands, run as \`${ctx.cliCmd} -C <repo> <command>\` (\`${ctx.cliCmd} help\` lists every command):`,
      ...readCommands(`${ctx.cliCmd} -C <repo>`),
      ...cliAlias(ctx)
    ].join("\n");
  }
  /**
   * PostToolUse (Read / Shell) handler: extracts read files & known slugs, computes fresh briefings
   * outside the lock, then enqueues (and immediately flushes for inline adapters) inside one short lock.
   */
  onPostRead({
    scope,
    files = [],
    shellCommand,
    shellKind = "posix",
    search: search2 = false,
    shellOutput,
    failed = false,
    globstar = false,
    cwd,
    budget: given
  }, ctx) {
    const budget = given ?? new Budget(ctx.budget);
    const baseCwd = cwd || null;
    const queuedOnly = () => ctx.delivery === "inline" ? this.flushQueued(scope, ctx, budget) : null;
    const allFiles = [...files];
    const knownByRoot = /* @__PURE__ */ new Map();
    const isShell = typeof shellCommand === "string" && shellCommand.length > 0;
    let whole = new Set(search2 ? [] : files);
    let searched = new Set(search2 ? files : []);
    let viewed = /* @__PURE__ */ new Set();
    if (isShell) {
      const parsed = shellKind === "powershell" ? parsePowerShellCommand(shellCommand, baseCwd) : parseShellCommand(shellCommand, baseCwd, { stdout: shellOutput, globstar });
      allFiles.push(...parsed.files);
      whole = parsed.wholeFiles;
      searched = parsed.searchFiles;
      viewed = parsed.viewedWhole;
      if (!failed) {
        for (const [root, slugs] of parsed.knownSlugsByRoot) {
          const set = knownByRoot.get(root) ?? /* @__PURE__ */ new Set();
          slugs.forEach((s) => set.add(s));
          knownByRoot.set(root, set);
        }
      }
    }
    const byRoot = /* @__PURE__ */ new Map();
    const allByRoot = /* @__PURE__ */ new Map();
    const searchedByRoot = /* @__PURE__ */ new Map();
    const viewedByRoot = /* @__PURE__ */ new Map();
    const tag = (map, root, rel) => {
      const rels = map.get(root) ?? [];
      if (!rels.includes(rel)) rels.push(rel);
      map.set(root, rels);
    };
    for (const file of allFiles.filter(Boolean)) {
      const found = locate(baseCwd, file);
      if (!found) continue;
      if (searched.has(file)) tag(searchedByRoot, found.root, found.rel);
      if (viewed.has(file)) tag(viewedByRoot, found.root, found.rel);
      let dir;
      try {
        dir = readConfig(found.root).config.records;
      } catch {
        continue;
      }
      const recordMatch = found.rel.startsWith(`${dir}/`) ? found.rel.slice(dir.length + 1).match(/^([^/]+)\.md$/) : null;
      if (recordMatch && !whole.has(file)) continue;
      const allRels = allByRoot.get(found.root) ?? [];
      if (!allRels.includes(found.rel)) allRels.push(found.rel);
      allByRoot.set(found.root, allRels);
      if (recordMatch) {
        if (failed) continue;
        const set = knownByRoot.get(found.root) ?? /* @__PURE__ */ new Set();
        set.add(recordMatch[1]);
        knownByRoot.set(found.root, set);
      } else {
        const rels = byRoot.get(found.root) ?? [];
        if (!rels.includes(found.rel)) rels.push(found.rel);
        byRoot.set(found.root, rels);
      }
    }
    for (const [root, rels] of allByRoot) {
      let ignored;
      try {
        ignored = ignoredPaths(root, rels);
      } catch {
        continue;
      }
      if (ignored.size === 0) continue;
      const kept = rels.filter((rel) => !ignored.has(rel));
      if (kept.length > 0) allByRoot.set(root, kept);
      else allByRoot.delete(root);
      const adr = (byRoot.get(root) ?? []).filter((rel) => !ignored.has(rel));
      if (adr.length > 0) byRoot.set(root, adr);
      else byRoot.delete(root);
    }
    if (allByRoot.size === 0 && knownByRoot.size === 0) return queuedOnly();
    const snapshot = this.store.read(scope.agentKey);
    const shownSet = new Set(snapshot.shown);
    for (const [root, slugs] of knownByRoot) {
      for (const slug of slugs) shownSet.add(seen(root, slug));
    }
    const readSources = this.sources.filter((s) => s.appliesOn.includes("read"));
    const computedItems = [];
    const silentShownKeys = [];
    for (const [root, allRels] of allByRoot) {
      const adrRels = byRoot.get(root) ?? [];
      for (const source of readSources) {
        try {
          const contribution = source.collect({
            mode: "read",
            root,
            files: allRels,
            adrFiles: adrRels,
            shown: shownSet,
            isShell,
            partial: isShell || search2,
            searchFiles: searchedByRoot.get(root) ?? [],
            viewedWhole: viewedByRoot.get(root) ?? [],
            ctx
          });
          computedItems.push(...contribution.items);
          silentShownKeys.push(...contribution.silentShownKeys);
        } catch {
        }
      }
    }
    if (computedItems.length === 0 && silentShownKeys.length === 0 && knownByRoot.size === 0) return queuedOnly();
    return this.store.update(scope.agentKey, (state) => {
      for (const [root, slugs] of knownByRoot) noteKnown(state, root, [...slugs]);
      if (ctx.delivery !== "inline") {
        enqueue(state, computedItems, silentShownKeys);
        return null;
      }
      enqueue(state, [], silentShownKeys);
      const queued = flush(state, this.sources, ctx, budget);
      if (state.pending.length > 0) {
        enqueue(state, computedItems);
        return queued;
      }
      const own = deliver(state, computedItems, this.sources, (xs) => this.renderAll(xs, ctx, state), budget);
      return [queued, own].filter(Boolean).join("\n") || null;
    });
  }
  /**
   * PreToolUse (Edit / Write) handler: pauses an edit once with applicable edit-mode briefings
   * (e.g. ADRs & stale markers, never scoped rules) if unseen; otherwise reminds once per file which records are in
   * force (inline as context, queued on deferred harnesses). Records written files and repos for Stop (not on a
   * pause: the re-sent edit records them), and clears any stale `lastStopBlock`.
   */
  onPreEdit({ scope, files, cwd }, ctx) {
    const baseCwd = cwd || null;
    const byRoot = /* @__PURE__ */ new Map();
    for (const file of files.filter(Boolean)) {
      const found = locate(baseCwd, file);
      if (!found) continue;
      const rels = byRoot.get(found.root) ?? [];
      if (!rels.includes(found.rel)) rels.push(found.rel);
      byRoot.set(found.root, rels);
    }
    if (byRoot.size === 0) return { deny: false, reason: "" };
    const agentSnapshot = this.store.read(scope.agentKey);
    const sessionSnapshot = scope.agentKey === scope.sessionKey ? agentSnapshot : this.store.read(scope.sessionKey);
    const parentKey = scope.parentSessionKey && scope.parentSessionKey !== scope.sessionKey ? scope.parentSessionKey : null;
    const parentSnapshot = parentKey ? this.store.read(parentKey) : null;
    const shownSet = new Set(agentSnapshot.shown);
    const editSources = this.sources.filter((s) => s.appliesOn.includes("edit"));
    const computedItems = this.editItems(byRoot, shownSet, ctx);
    const reminder = computedItems.length === 0 ? this.reminders(byRoot, shownSet) : { items: [], silent: [] };
    const writeKeys = [...byRoot].flatMap(([root, rels]) => rels.map((rel) => writeKey(root, rel)));
    const needsSessionUpdate = Boolean(sessionSnapshot.lastStopBlock) || [...byRoot].some(([root, rels]) => !filesNoted(sessionSnapshot, root, rels));
    const needsParentUpdate = parentSnapshot !== null && (Boolean(parentSnapshot.lastStopBlock) || [...byRoot].some(([root, rels]) => !filesNoted(parentSnapshot, root, rels)));
    const needsAgentUpdate = computedItems.length > 0 || reminder.items.length > 0 || reminder.silent.length > 0;
    if (!needsSessionUpdate && !needsAgentUpdate && !needsParentUpdate) return { deny: false, reason: "" };
    const updateSession = (state, paused) => {
      if (!paused) for (const [root, rels] of byRoot) noteFiles(state, root, rels);
      delete state.lastStopBlock;
    };
    const relLabel = [...byRoot.values()].flat().join(", ");
    const updateAgent = (state) => {
      const surviving = unseen(computedItems, new Set(state.shown));
      if (surviving.length > 0) {
        const reason2 = this.pause(state, surviving, editSources, ctx, relLabel);
        if (reason2) markShown(state, writeKeys);
        return { reason: reason2, context: null };
      }
      markShown(state, reminder.silent);
      if (ctx.delivery === "inline") {
        return { reason: null, context: this.queuedThen(state, reminder.items, ctx, new Budget(ctx.budget)) };
      }
      enqueue(state, reminder.items);
      return { reason: null, context: null };
    };
    let outcome = { reason: null, context: null };
    if (scope.agentKey === scope.sessionKey) {
      outcome = this.store.update(scope.agentKey, (state) => {
        const result = updateAgent(state);
        updateSession(state, result.reason !== null);
        return result;
      });
    } else {
      if (needsAgentUpdate) outcome = this.store.update(scope.agentKey, updateAgent);
      const paused = outcome.reason !== null;
      if (needsSessionUpdate) this.store.update(scope.sessionKey, (state) => updateSession(state, paused));
    }
    if (outcome.reason === null && parentKey && needsParentUpdate) {
      this.store.update(parentKey, (state) => updateSession(state, false));
    }
    const { reason, context } = outcome;
    if (reason) return { deny: true, reason };
    return context ? { deny: false, reason: "", context } : { deny: false, reason: "" };
  }
  /**
   * PreToolUse (shell) handler: stores the time, and the opted-in repos in play (the cwd's, the session's, and those of
   * paths in the command), keyed by the tool call id; runs no git. Never blocks; without an id or a repo it does
   * nothing.
   */
  onPreShell({ scope, command, toolUseId, cwd }) {
    if (!toolUseId || !scope.agentKey) return;
    const at = Date.now();
    const baseCwd = cwd || null;
    const roots = /* @__PURE__ */ new Set();
    const cwdRoot = baseCwd ? findRoot(baseCwd) : null;
    if (cwdRoot) roots.add(cwdRoot);
    for (const root of this.store.read(scope.sessionKey).roots) {
      if (existsSync11(join18(root, CONFIG_FILE))) roots.add(root);
    }
    for (const root of commandRoots(command, baseCwd)) roots.add(root);
    if (roots.size === 0) return;
    this.store.update(scope.agentKey, (state) => {
      const kept = Object.entries(state.shell ?? {}).sort(([, a], [, b]) => b.at - a.at).slice(0, MAX_SNAPSHOTS - 1);
      state.shell = { ...Object.fromEntries(kept), [toolUseId]: { at, roots: [...roots] } };
    });
  }
  /**
   * A shell call refused before it ran (Claude Code's auto-mode classifier): drops its pre-shell time uncompared, as the
   * command changed nothing. Held on, it would be compared at the next Stop and charged with whatever changed since. A
   * call the user refuses at the permission prompt sends no such event: its time is compared at Stop.
   */
  onShellDenied({ scope, toolUseId }) {
    if (!toolUseId || !scope.agentKey) return;
    if (!this.store.read(scope.agentKey).shell?.[toolUseId]) return;
    this.store.update(scope.agentKey, (state) => takeSnapshot(state, toolUseId));
  }
  /**
   * PostToolUse (shell) handler: the files in the tool call's roots that changed since its pre-shell time become this
   * session's files (Stop); unseen records or stale markers for them are returned as a block message (queued on
   * deferred harnesses), and the changed files with none get first-write reminders. Drops the stored time. The
   * session's files are noted before anything is marked shown, so a failure there loses no rendered text.
   */
  onPostShell({ scope, toolUseId, blocks = false, budget: given }, ctx) {
    const budget = given ?? new Budget(ctx.budget);
    const none = { block: null, context: null };
    if (!toolUseId || !scope.agentKey) return none;
    const snapshot = this.store.read(scope.agentKey).shell?.[toolUseId];
    if (!snapshot) return none;
    const byRoot = compareRoots([snapshot]);
    const dropSnapshot = (state) => {
      takeSnapshot(state, toolUseId);
    };
    if (byRoot.size === 0) {
      this.store.update(scope.agentKey, dropSnapshot);
      return none;
    }
    const folded = massChange(byRoot, ctx);
    if (folded) {
      return this.store.update(scope.agentKey, (state) => {
        dropSnapshot(state);
        if (ctx.delivery !== "inline") {
          enqueue(state, [massChangeNote(byRoot, toolUseId, folded)]);
          return none;
        }
        const queued = flush(state, this.sources, ctx, budget, folded.length + 1);
        budget.spend(folded);
        return { block: null, context: [queued, folded].filter(Boolean).join("\n") };
      });
    }
    const shownSet = new Set(this.store.read(scope.agentKey).shown);
    const computedItems = this.editItems(byRoot, shownSet, ctx);
    const reminder = this.reminders(byRoot, shownSet, new Set(computedItems.flatMap((i) => i.keys)));
    const label = listLabel([...byRoot.values()].flat());
    const updateSession = (state) => {
      for (const [root, rels] of byRoot) noteFiles(state, root, rels);
      delete state.lastStopBlock;
    };
    const parentKey = scope.parentSessionKey && scope.parentSessionKey !== scope.sessionKey ? scope.parentSessionKey : null;
    if (parentKey && parentKey !== scope.agentKey) this.store.update(parentKey, updateSession);
    if (scope.agentKey !== scope.sessionKey) this.store.update(scope.sessionKey, updateSession);
    return this.store.update(scope.agentKey, (state) => {
      dropSnapshot(state);
      if (scope.agentKey === scope.sessionKey) updateSession(state);
      const surviving = unseen(computedItems, new Set(state.shown));
      markShown(state, reminder.silent);
      if (surviving.length > 0) {
        const blocking = blocks && ctx.delivery === "inline";
        const changes = surviving.map((item) => shellChange(item, label, { blocking }));
        const keys = new Set(changes.flatMap((i) => i.keys));
        state.pending = state.pending.filter((p) => !supersededBy(p, keys));
        if (ctx.delivery !== "inline") {
          markShown(state, reminder.held);
          enqueue(state, [...changes, ...reminder.items]);
          return none;
        }
        const render = (xs) => this.renderAll(xs, ctx, state);
        const first = fitItems(changes.slice(0, 1), this.sources, render, budget.total, budget.total);
        const queued = flush(state, this.sources, ctx, budget, (first.text?.length ?? 0) + 1);
        const block = deliver(state, changes, this.sources, render, budget);
        if (block) markShown(state, reminder.held);
        const reminded = deliver(state, reminder.items, this.sources, render, budget);
        return { block, context: [queued, reminded].filter(Boolean).join("\n") || null };
      }
      enqueue(state, reminder.items);
      return ctx.delivery === "inline" ? { block: null, context: flush(state, this.sources, ctx, budget) } : none;
    });
  }
  /**
   * A finished shell call, in one call for every harness: compares the files changed since its pre-shell time first,
   * so a record the command both changed and read is told as a change, then briefs what it showed, each half failing
   * open on its own. A `taskId` (the command went on in the background) defers the comparison to the first Stop after
   * the task ends. Shares one budget across all it returns.
   */
  onShellCall({ scope, toolUseId, taskId, command, shellKind, output, failed, blocks, globstar, cwd }, ctx) {
    const budget = new Budget(ctx.budget);
    let shell = { block: null, context: null };
    try {
      const deferred = taskId ? this.onBackgroundShell({ scope, toolUseId, taskId }) : false;
      if (!deferred) shell = this.onPostShell({ scope, toolUseId, blocks, budget }, ctx);
    } catch {
    }
    let briefing = null;
    try {
      briefing = this.onPostRead(
        { scope, shellCommand: command, shellKind, shellOutput: output, failed, globstar, cwd, budget },
        ctx
      );
    } catch (err) {
      if (!shell.block && !shell.context) throw err;
    }
    return { block: shell.block, notes: shell.context, briefing };
  }
  /**
   * PostToolUse (shell) for a command that went on running in the background: moves its pre-shell time from the
   * agent's state to the session's, keyed by the harness's task id, to be compared at the first Stop after the task
   * ends. Drops background times older than a day. Returns whether one was kept.
   */
  onBackgroundShell({ scope, toolUseId, taskId }) {
    if (!toolUseId || !scope.agentKey || !scope.sessionKey) return false;
    if (!this.store.read(scope.agentKey).shell?.[toolUseId]) return false;
    const snapshot = this.store.update(scope.agentKey, (state) => takeSnapshot(state, toolUseId));
    if (!snapshot) return false;
    const now = Date.now();
    this.store.update(scope.sessionKey, (state) => {
      const kept = Object.entries(state.background ?? {}).filter(([id, snap]) => id !== taskId && now - snap.at < BACKGROUND_TTL_MS).sort(([, a], [, b]) => b.at - a.at).slice(0, MAX_BACKGROUND - 1);
      state.background = { ...Object.fromEntries(kept), [taskId]: snapshot };
    });
    return true;
  }
  /**
   * At Stop: compares every kept background time whose task is not in `running` (one listing per root for all of
   * them), drops those and any older than a day, and records the changed files as the session's (so the same Stop's
   * comment check covers them) unless they are a mass change.
   */
  endedBackground(scope, running, ctx) {
    const none = /* @__PURE__ */ new Map();
    if (!scope.sessionKey) return none;
    const kept = this.store.read(scope.sessionKey).background ?? {};
    const live = new Set(running);
    const now = Date.now();
    const expired = Object.keys(kept).filter((id) => now - kept[id].at >= BACKGROUND_TTL_MS);
    const ended = Object.keys(kept).filter((id) => !live.has(id) && now - kept[id].at < BACKGROUND_TTL_MS);
    if (ended.length === 0 && expired.length === 0) return none;
    const byRoot = compareRoots(ended.map((id) => kept[id]));
    const own = massChange(byRoot, ctx) === null;
    const parentKey = scope.parentSessionKey && scope.parentSessionKey !== scope.sessionKey ? scope.parentSessionKey : null;
    this.store.update(scope.sessionKey, (state) => {
      const rest = Object.fromEntries(
        Object.entries(state.background ?? {}).filter(([id]) => !ended.includes(id) && !expired.includes(id))
      );
      if (Object.keys(rest).length > 0) state.background = rest;
      else delete state.background;
      if (own && byRoot.size > 0) {
        for (const [root, rels] of byRoot) noteFiles(state, root, rels);
        delete state.lastStopBlock;
      }
    });
    if (own && byRoot.size > 0 && parentKey) {
      this.store.update(parentKey, (state) => {
        for (const [root, rels] of byRoot) noteFiles(state, root, rels);
        delete state.lastStopBlock;
      });
    }
    return byRoot;
  }
  /**
   * At Stop: compares the agent's foreground start times still held (a call whose post hook never came: cut off, such
   * as one the user cancelled) as a post-shell hook would, drops them, and records the changed files as the session's
   * unless they are a mass change. Nothing is compared when the harness says work is still running (`idle`
   * false): a held call may not have ended.
   */
  heldForeground(scope, idle, ctx) {
    const none = /* @__PURE__ */ new Map();
    if (idle === false || !scope.agentKey) return none;
    const held = this.store.read(scope.agentKey).shell ?? {};
    const ids = Object.keys(held);
    if (ids.length === 0) return none;
    const byRoot = compareRoots(ids.map((id) => held[id]));
    this.store.update(scope.agentKey, (state) => {
      for (const id of ids) takeSnapshot(state, id);
    });
    if (byRoot.size > 0 && massChange(byRoot, ctx) === null) {
      const note = (state) => {
        for (const [root, rels] of byRoot) noteFiles(state, root, rels);
        delete state.lastStopBlock;
      };
      this.store.update(scope.sessionKey, note);
      const parentKey = scope.parentSessionKey && scope.parentSessionKey !== scope.sessionKey ? scope.parentSessionKey : null;
      if (parentKey) this.store.update(parentKey, note);
    }
    return byRoot;
  }
  /**
   * The Stop message for files a shell command changed with no post hook to tell them (one that ran in the background
   * when `background`, or a cut-off foreground call): unseen records or stale markers, rendered like a post-shell
   * message under what is left of the Stop output's `budget`, then first-write reminders for the changed files with
   * none. What does not fit is queued, unmarked; with nothing unseen, the reminders are queued for the next read.
   * Without a `budget` (a Stop that passes), everything is queued. A mass change is its one line instead.
   */
  tellStopChanges(scope, byRoot, budget, ctx, background) {
    if (byRoot.size === 0) return null;
    const folded = massChange(byRoot, ctx);
    if (folded) {
      if (budget && folded.length + 1 <= budget.remaining) {
        budget.spend(folded);
        return folded;
      }
      const id = `stop:${background ? "bg" : "fg"}:${Date.now()}`;
      this.store.update(scope.agentKey, (state) => enqueue(state, [massChangeNote(byRoot, id, folded)]));
      return null;
    }
    const shownSet = new Set(this.store.read(scope.agentKey).shown);
    const computedItems = this.editItems(byRoot, shownSet, ctx);
    const reminder = this.reminders(byRoot, shownSet, new Set(computedItems.flatMap((i) => i.keys)));
    if (computedItems.length === 0 && reminder.items.length === 0 && reminder.silent.length === 0) return null;
    const label = listLabel([...byRoot.values()].flat());
    return this.store.update(scope.agentKey, (state) => {
      const surviving = unseen(computedItems, new Set(state.shown));
      markShown(state, reminder.silent);
      if (surviving.length > 0) {
        const changes = surviving.map((item) => shellChange(item, label, { background }));
        const keys = new Set(changes.flatMap((i) => i.keys));
        state.pending = state.pending.filter((p) => !supersededBy(p, keys));
        if (!budget) {
          markShown(state, reminder.held);
          enqueue(state, [...changes, ...reminder.items]);
          return null;
        }
        const render = (xs) => this.renderAll(xs, ctx, state);
        const block = deliver(state, changes, this.sources, render, budget);
        if (block) markShown(state, reminder.held);
        const reminded = deliver(state, reminder.items, this.sources, render, budget);
        return [block, reminded].filter(Boolean).join("\n") || null;
      }
      enqueue(state, reminder.items);
      return null;
    });
  }
  /**
   * PreInvocation handler (for deferred adapters like `agy`): flushes queued read briefings.
   */
  onPreInvocation({ scope }, ctx) {
    return this.flushQueued(scope, ctx, new Budget(ctx.budget));
  }
  /**
   * Stop handler: compares the shell commands that ended with no post hook to tell them (background commands the
   * harness no longer lists as running, and held foreground calls unless the harness says work is still running), then,
   * at a handover that is not already a continuation (keyed turns are never treated as one), runs git status and all
   * registered stop checks outside the lock for every dirty repo. Shell changes alone never block: with no check line,
   * their messages are queued for the next tool call and the Stop passes. A Stop the checks block carries, under one
   * budget, the unflagged lines (lint, whole) first, then the flagged lines (long comments) that fit, then the
   * shell-change messages in what is left; what does not fit stays unflagged or queued. A Stop that may not block (a
   * continuation, or no handover) queues the messages too.
   */
  onStop(params, ctx) {
    const pass = { block: false, reason: "" };
    const stopParams = params.stopTurnKey ? params : { ...params, stopTurnKey: void 0 };
    const { scope } = stopParams;
    const foreground = this.heldForeground(scope, stopParams.idle, ctx);
    const background = stopParams.runningTasks ? this.endedBackground(scope, stopParams.runningTasks, ctx) : /* @__PURE__ */ new Map();
    const queueChanges = () => {
      try {
        this.tellStopChanges(scope, foreground, null, ctx, false);
        this.tellStopChanges(scope, background, null, ctx, true);
      } catch {
      }
    };
    const continuing = stopParams.alreadyContinuing === true && stopParams.stopTurnKey === void 0;
    if (continuing || stopParams.handover === false) {
      queueChanges();
      return pass;
    }
    let prepared = null;
    try {
      prepared = this.prepareStop(stopParams, ctx);
    } catch {
    }
    const budget = new Budget(ctx.budget);
    budget.spend(prepared && prepared.whole.length > 0 ? prepared.whole.join("\n") : null);
    let lines = [];
    try {
      lines = prepared ? this.claimStop(stopParams, prepared, budget) : [];
    } catch {
    }
    if (lines.length === 0) {
      queueChanges();
      return pass;
    }
    let shell = [];
    try {
      shell = [
        this.tellStopChanges(scope, foreground, budget, ctx, false),
        this.tellStopChanges(scope, background, budget, ctx, true)
      ];
    } catch {
    }
    return { block: true, reason: [...lines, ...shell].filter(Boolean).join("\n") };
  }
  /**
   * The stop checks prepared lock-free for every dirty repo, or null when there is nothing to check (no dirty repo, or
   * this turn already blocked on the same repos). `whole` holds the lines of checks with no flag keys (lint).
   */
  prepareStop({ scope, workspaceDirs, stopTurnKey }, ctx) {
    const snapshot = this.store.read(scope.sessionKey);
    const homeRoots = canonicalDirs(workspaceDirs).map((dir) => findRoot(dir)).filter((r) => r !== null);
    const homeSet = new Set(homeRoots);
    const roots = [.../* @__PURE__ */ new Set([...homeRoots, ...snapshot.roots])].filter(
      (root) => typeof root === "string" && existsSync11(join18(root, CONFIG_FILE))
    );
    const dirtyRoots = roots.filter((root) => {
      try {
        return git(["status", "--porcelain"], root).trim() !== "";
      } catch {
        return false;
      }
    });
    if (dirtyRoots.length === 0) {
      if (stopTurnKey !== void 0 && scope.sessionKey && snapshot.lastStopBlock) {
        this.store.update(scope.sessionKey, (state) => {
          delete state.lastStopBlock;
        });
      }
      return null;
    }
    const stopSig = stopTurnKey !== void 0 && scope.sessionKey ? createHash5("sha256").update(`${stopTurnKey}\0${[...dirtyRoots].sort().join("\0")}`).digest("hex").slice(0, 24) : null;
    if (stopSig && snapshot.lastStopBlock === stopSig) return null;
    const snapshotFlagged = new Set(snapshot.flagged);
    const checks = [];
    for (const root of dirtyRoots) {
      const where = homeSet.has(root) && homeSet.size === 1 ? "" : ` in ${root}`;
      for (const check of this.stopChecks) {
        try {
          const files = snapshot.files?.[root] ?? [];
          const result = check.prepare({ root, where, flagged: snapshotFlagged, files, ctx });
          if (result) checks.push(result);
        } catch {
        }
      }
    }
    const whole = checks.filter((c) => c.flagKeys.length === 0).flatMap((c) => c.format(/* @__PURE__ */ new Set()));
    return { checks, whole, stopSig, hadLastStopBlock: Boolean(snapshot.lastStopBlock) };
  }
  /**
   * The Stop's check lines: `whole` (already charged to `budget`), then each flagged check's lines for as many of its
   * unflagged keys as fit what is left of `budget`. Claims only the keys rendered, once per session (and once per turn
   * where keyed). Returns no lines if this turn already blocked on the same repos.
   */
  claimStop({ scope, stopTurnKey }, prepared, budget) {
    const { checks, whole, stopSig, hadLastStopBlock } = prepared;
    const flaggedChecks = checks.filter((c) => c.flagKeys.length > 0);
    const render = (flagged) => {
      const lines2 = [...whole];
      for (const check of flaggedChecks) {
        const fitted = fitFlagged(check, flagged, budget);
        lines2.push(...fitted.lines);
        fitted.keys.forEach((k) => flagged.add(k));
      }
      return lines2;
    };
    const needsStoreUpdate = Boolean(scope.sessionKey) && (flaggedChecks.length > 0 || checks.length > 0 && Boolean(stopSig) || stopTurnKey !== void 0 && hadLastStopBlock);
    if (!needsStoreUpdate) return render(/* @__PURE__ */ new Set());
    let lines = [];
    this.store.update(scope.sessionKey, (state) => {
      if (stopSig && state.lastStopBlock === stopSig) return;
      const live = new Set(state.flagged);
      lines = render(live);
      if (live.size !== state.flagged.length) state.flagged = [...live];
      if (lines.length > 0 && stopSig) {
        state.lastStopBlock = stopSig;
      } else if (lines.length === 0 && stopTurnKey !== void 0 && state.lastStopBlock) {
        delete state.lastStopBlock;
      }
    });
    return lines;
  }
};
function fitFlagged(check, flagged, budget) {
  const fresh = check.flagKeys.filter((k) => !flagged.has(k));
  const text = (n) => check.format(new Set(fresh.slice(0, n))).join("\n");
  const fits = (n) => text(n).length <= budget.remaining - 1;
  let lo = 0;
  let hi = fresh.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (fits(mid)) lo = mid;
    else hi = mid - 1;
  }
  if (lo === 0 && fresh.length > 0 && budget.remaining >= budget.total) lo = 1;
  if (lo === 0) return { lines: [], keys: [] };
  const keys = fresh.slice(0, lo);
  const lines = check.format(new Set(keys));
  budget.spend(lines.join("\n"));
  return { lines, keys };
}
function renderShellChange(items, sources, ctx, label, {
  background = false,
  blocking = false,
  shown = /* @__PURE__ */ new Set()
} = {}) {
  const body = [];
  for (const source of sources) {
    const mine = items.filter((i) => i.sourceId === source.id);
    if (mine.length === 0) continue;
    const rendered = source.render(mine, ctx, { mode: "edit", rel: label, shown });
    if (rendered) body.push(...rendered.split("\n").slice(1));
  }
  if (body.length === 0) return null;
  const fullRecord = `open \`<slug>.md\` or run \`${ctx.cliCmd} show <slug>\` only if you need the full record`;
  const command = `your ${background ? "background " : ""}shell command`;
  return [
    // A block says why it stops the agent: these records are new to it.
    blocking ? `Records you haven't seen yet apply to ${label}, which changed while ${command} ran (${fullRecord}):` : `${label} changed while ${command} ran; these records apply (${fullRecord}):`,
    ...body,
    // Chochin cannot tell which session wrote a file: another session or tool in the worktree may have.
    "If your command did not change a file (another session or tool in this worktree did), say so in one line and carry on; otherwise check your change against these records."
  ].join("\n");
}
function createDefaultHookEngine(store = new FileSessionStore()) {
  return new HookEngine(
    store,
    [new AdrBriefingSource(), new ScopedRuleBriefingSource()],
    [new LintStopCheck(), new LongCommentStopCheck()]
  );
}

// src/hooks/adapters/base.ts
import { readFileSync as readFileSync7 } from "node:fs";
function quotePath(path, platform = process.platform) {
  if (platform === "win32") return `"${path.replaceAll('"', '\\"')}"`;
  return `'${path.replaceAll("'", "'\\''")}'`;
}
function shellGlobstar(shell) {
  return /(^|[\\/])zsh(\.exe)?$/i.test(shell ?? "");
}
var BaseHarnessAdapter = class {
  engine;
  constructor(engine) {
    this.engine = engine;
  }
  readStdin() {
    return readFileSync7(0, "utf8");
  }
  runFromStdin(event) {
    try {
      this.beforeStdin?.(event);
    } catch {
    }
    try {
      const raw = JSON.parse(this.readStdin());
      if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
        throw new Error("invalid hook payload");
      }
      const out = this.handle(event, raw);
      if (out) process.stdout.write(out);
    } catch {
      const fallback = this.noop(event);
      if (fallback) process.stdout.write(fallback);
    }
  }
};

// src/hooks/adapters/agy.ts
var AGY_BUDGET = 9e3;
var EDIT_TOOLS = /* @__PURE__ */ new Set([
  "edit_file",
  "write_file",
  "write_to_file",
  "replace_file_content",
  "multi_replace_file_content"
]);
var READ_TOOLS = /* @__PURE__ */ new Set(["read_file", "view_file"]);
var SHELL_TOOLS = /* @__PURE__ */ new Set(["run_command"]);
function agyContext(opts = {}) {
  const bundle = opts.bundle ?? bundlePath();
  return {
    // A plugin cannot put a command on the agent's PATH.
    cliCmd: `node ${quotePath(bundle, opts.platform)}`,
    cliOnPath: false,
    skillName: "maintain",
    delivery: "deferred",
    nativeRuleDirs: [],
    nativeRulesOnShellView: false,
    // Live probe verified agy shows PreToolUse deny reasons to the agent.
    searchNamesOnly: true,
    budget: AGY_BUDGET
  };
}
function agyScope(input) {
  const id = firstString(input.conversationId);
  const root = firstString(input.rootConversationId);
  return { agentKey: id, sessionKey: id, parentSessionKey: root && root !== id ? root : null };
}
function workspaceDirsOf(input) {
  const paths = Array.isArray(input.workspacePaths) ? input.workspacePaths.filter((p) => typeof p === "string" && p.length > 0) : [];
  const cwd = firstString(input.cwd);
  return cwd ? [...paths, cwd] : [...paths];
}
function parseToolArgs(toolCall) {
  const raw = toolCall?.args;
  if (!raw) return {};
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return parsed !== null && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
  return typeof raw === "object" && !Array.isArray(raw) ? raw : {};
}
function shellCallKey(toolCall, command) {
  const id = firstString(toolCall?.id);
  return id ? `id:${id}` : `cmd:${createHash6("sha256").update(command).digest("hex").slice(0, 24)}`;
}
function firstString(...values) {
  for (const v of values) {
    if (typeof v === "string" && v.length > 0) return v;
  }
  return null;
}
var TRUNCATION_BANNER = /^The tool's output was truncated[^\n]*\r?\n\r?\nHere is a preview[^\n]*:(?:[^\S\n]*\r?\n)+/;
var DURATION_HEADER = /^Duration:[^\n]*(?:[^\S\n]*\r?\n)+/;
var EXIT_HEADER = /^Command exited with code (-?\d+)\.[^\S\n]*(?:\r?\n|$)/;
var OUTPUT_HEADER = /^\s*Command output:[^\S\n]*(?:\r?\n|$)/;
function stripAgyShellPrefix(result) {
  let text = result;
  const truncated = TRUNCATION_BANNER.exec(text);
  if (truncated) text = text.slice(truncated[0].length);
  const duration = DURATION_HEADER.exec(text);
  if (duration) text = text.slice(duration[0].length);
  return text;
}
function agyShellOutput(input) {
  const { result } = input;
  if (typeof result !== "string") return firstString(input.error) ? "" : void 0;
  const stripped = stripAgyShellPrefix(result);
  const exit = EXIT_HEADER.exec(stripped);
  if (!exit) return result;
  const rest = stripped.slice(exit[0].length);
  const output = OUTPUT_HEADER.exec(rest);
  return output ? rest.slice(output[0].length) : "";
}
function agyShellFailed(input) {
  if (firstString(input.error)) return true;
  if (typeof input.result !== "string") return false;
  const exit = EXIT_HEADER.exec(stripAgyShellPrefix(input.result));
  return exit !== null && Number(exit[1]) !== 0;
}
function shellCwd(args, cwd) {
  const dir = firstString(args.Cwd, args.cwd);
  if (!dir) return cwd;
  if (isAbsolute5(dir)) return dir;
  return cwd ? resolve5(cwd, dir) : void 0;
}
var AgyAdapter = class extends BaseHarnessAdapter {
  name = "agy";
  context;
  env;
  constructor(opts = {}) {
    super(opts.engine ?? createDefaultHookEngine(opts.store ?? new FileSessionStore(opts.stateDir)));
    this.env = opts.env ?? process.env;
    this.context = agyContext(opts);
  }
  noop(event) {
    if (event === "pre-edit" || event === "stop") return JSON.stringify({ decision: "allow" });
    return "{}";
  }
  handle(event, input) {
    const scope = agyScope(input);
    const dirs = workspaceDirsOf(input);
    const cwd = firstString(input.cwd) ?? dirs[0];
    switch (event) {
      case "session-start": {
        const text = this.engine.onSessionStart(
          {
            scope,
            workspaceDirs: dirs,
            isCompact: Boolean(input.isCompact || input.source === "compact")
          },
          this.context
        );
        return text ? JSON.stringify({ injectSteps: [{ systemMessage: { systemMessage: text } }] }) : "{}";
      }
      case "pre-edit": {
        const name = firstString(input.toolCall?.name);
        if (name && !EDIT_TOOLS.has(name)) return JSON.stringify({ decision: "allow" });
        const args = parseToolArgs(input.toolCall);
        const file = firstString(args.Path, args.TargetFile, args.file_path);
        if (!file) return JSON.stringify({ decision: "allow" });
        const { deny, reason } = this.engine.onPreEdit({ scope, files: [file], cwd }, this.context);
        return deny ? JSON.stringify({ decision: "deny", reason }) : JSON.stringify({ decision: "allow" });
      }
      case "pre-shell": {
        const name = firstString(input.toolCall?.name) ?? "";
        const args = parseToolArgs(input.toolCall);
        const command = firstString(args.CommandLine, args.command);
        if (SHELL_TOOLS.has(name) && command) {
          this.engine.onPreShell({
            scope,
            command,
            toolUseId: shellCallKey(input.toolCall, command),
            cwd: shellCwd(args, cwd)
          });
        }
        return "{}";
      }
      case "post-read": {
        const name = firstString(input.toolCall?.name) ?? "";
        const args = parseToolArgs(input.toolCall);
        if (READ_TOOLS.has(name)) {
          if (!firstString(input.error)) {
            const file = firstString(args.Path, args.AbsolutePath, args.file_path);
            if (file) this.engine.onPostRead({ scope, files: [file], cwd }, this.context);
          }
        } else if (SHELL_TOOLS.has(name)) {
          const command = firstString(args.CommandLine, args.command);
          if (command) {
            this.engine.onShellCall(
              {
                scope,
                toolUseId: shellCallKey(input.toolCall, command),
                command,
                output: agyShellOutput(input),
                failed: agyShellFailed(input),
                globstar: shellGlobstar(this.env.SHELL),
                cwd: shellCwd(args, cwd)
              },
              this.context
            );
          }
        }
        return "{}";
      }
      case "pre-invocation": {
        const text = this.engine.onPreInvocation({ scope }, this.context);
        return text ? JSON.stringify({ injectSteps: [{ systemMessage: { systemMessage: text } }] }) : "{}";
      }
      case "stop": {
        const terminationReason = firstString(input.terminationReason);
        const lastUserInput = typeof input.lastUserInput === "string" ? input.lastUserInput : "";
        const { block, reason } = this.engine.onStop(
          {
            scope,
            workspaceDirs: dirs,
            // A continuation an earlier Stop hook started: `continuationActive` when sent, else `executionNum > 0`.
            alreadyContinuing: typeof input.continuationActive === "boolean" ? input.continuationActive : typeof input.executionNum === "number" && input.executionNum > 0,
            // The agent ended its turn itself (no further tool call), not on an error, cut-off, or active subagent/task
            // (`IsDaemon: true` keeps `fullyIdle: true`, so `fullyIdle: false` means non-daemon work is still running).
            handover: (!terminationReason || terminationReason === "NO_TOOL_CALL") && input.fullyIdle !== false,
            // false: background commands or async tasks are still running.
            idle: typeof input.fullyIdle === "boolean" ? input.fullyIdle : void 0,
            stopTurnKey: scope.sessionKey && lastUserInput ? lastUserInput : void 0
          },
          this.context
        );
        return block ? JSON.stringify({ decision: "continue", reason }) : JSON.stringify({ decision: "allow" });
      }
      default:
        return this.noop(event);
    }
  }
};

// src/hooks/adapters/claude.ts
import { appendFileSync, existsSync as existsSync12, readFileSync as readFileSync8, statSync as statSync9 } from "node:fs";
import { resolve as resolve6, win32 } from "node:path";
var CLAUDE_BUDGET = 9e3;
var SHELL_TOOLS2 = /* @__PURE__ */ new Set(["Bash", "PowerShell"]);
function nonEmptyString(value) {
  return typeof value === "string" && value.length > 0 ? value : null;
}
function windowsBundle(env) {
  const root = nonEmptyString(env.CLAUDE_PLUGIN_ROOT);
  return root ? win32.join(root, "lib", "chochin.mjs") : bundlePath();
}
function claudeContext(opts = {}) {
  const platform = opts.platform ?? process.platform;
  const windows = platform === "win32";
  return {
    cliCmd: windows ? `node ${quotePath(windowsBundle(opts.env ?? process.env), platform)}` : "chochin",
    cliOnPath: !windows,
    skillName: "chochin:maintain",
    delivery: "inline",
    nativeRuleDirs: [CLAUDE_RULES_DIR],
    nativeRulesOnShellView: true,
    searchNamesOnly: true,
    budget: CLAUDE_BUDGET
  };
}
function statIs(abs, kind) {
  try {
    const st = statSync9(abs);
    return kind === "file" ? st.isFile() : st.isDirectory();
  } catch {
    return false;
  }
}
function grepReadFiles(input, response, cwd) {
  if (input.output_mode !== "content") return [];
  const res = response !== null && typeof response === "object" && !Array.isArray(response) ? response : {};
  if (res.numLines === 0) return [];
  const content = typeof res.content === "string" ? res.content : "";
  const searchPath = typeof input.path === "string" && input.path.length > 0 ? resolve6(cwd, input.path) : null;
  if (searchPath && statIs(searchPath, "file")) return content.trim().length > 0 ? [searchPath] : [];
  const bases = [searchPath && statIs(searchPath, "dir") ? searchPath : null, cwd].filter((b) => !!b);
  const named = Array.isArray(res.filenames) ? res.filenames.filter((n) => typeof n === "string" && n.length > 0) : [];
  return contentLineFiles(content, bases, named);
}
function backgroundTaskId(response) {
  if (response === null || typeof response !== "object" || Array.isArray(response)) return null;
  return nonEmptyString(response.backgroundTaskId);
}
function shellStdout(response) {
  if (response === null || typeof response !== "object" || Array.isArray(response)) return void 0;
  const out = response.stdout;
  return typeof out === "string" ? out : void 0;
}
var EXIT_CODE_LINE = /^Exit code -?\d+[^\S\r\n]*(?:\r?\n|$)/;
var TIMED_OUT_LINE = /^Command timed out after /m;
function failedShellOutput(input) {
  if (input.is_interrupt === true || typeof input.error !== "string") return "";
  const exit = EXIT_CODE_LINE.exec(input.error);
  if (!exit) return "";
  const rest = input.error.slice(exit[0].length);
  return TIMED_OUT_LINE.test(rest) ? "" : rest;
}
function runningTaskIds(tasks) {
  if (!Array.isArray(tasks)) return void 0;
  const ids = [];
  for (const task of tasks) {
    if (task === null || typeof task !== "object" || Array.isArray(task)) continue;
    const { id, status } = task;
    const taskId = nonEmptyString(id);
    if (taskId && status === "running") ids.push(taskId);
  }
  return ids;
}
function claudeScope(input) {
  const sessionKey = nonEmptyString(input.session_id);
  const agentId = nonEmptyString(input.agent_id);
  const agentKey = sessionKey ? agentId ? `${sessionKey}\0${agentId}` : sessionKey : null;
  return { agentKey, sessionKey };
}
function defineCommand(env, bundle, platform = process.platform) {
  if (platform === "win32") return;
  const file = env.CLAUDE_ENV_FILE;
  const root = env.CLAUDE_PLUGIN_ROOT;
  if (!file || !root && !bundle) return;
  const target = bundle ?? `${toPosix(root ?? "")}/lib/chochin.mjs`;
  const posixBundle = toPosix(target);
  const line = `chochin() { node '${posixBundle.replaceAll("'", "'\\''")}' "$@"; }
`;
  const current = existsSync12(file) ? readFileSync8(file, "utf8") : "";
  if (!current.includes(line)) {
    const prefix = current.length > 0 && !current.endsWith("\n") ? "\n" : "";
    appendFileSync(file, `${prefix}${line}`);
  }
}
var ClaudeAdapter = class extends BaseHarnessAdapter {
  name = "claude";
  context;
  platform;
  env;
  constructor(opts = {}) {
    super(opts.engine ?? createDefaultHookEngine(opts.store ?? new FileSessionStore(opts.stateDir)));
    this.platform = opts.platform ?? process.platform;
    this.env = opts.env ?? process.env;
    this.context = claudeContext({ platform: this.platform, env: this.env });
  }
  beforeStdin(event) {
    if (event !== "session-start") return;
    defineCommand(this.env, void 0, this.platform);
  }
  noop(_event) {
    return "";
  }
  handle(event, input) {
    const scope = claudeScope(input);
    const cwd = nonEmptyString(input.cwd) ?? void 0;
    const base = cwd ?? process.cwd();
    const toolName = nonEmptyString(input.tool_name);
    const toolInput = input.tool_input !== null && typeof input.tool_input === "object" && !Array.isArray(input.tool_input) ? input.tool_input : void 0;
    switch (event) {
      case "session-start": {
        const context = this.engine.onSessionStart(
          {
            scope,
            workspaceDirs: cwd ? [cwd] : [],
            isCompact: input.source === "compact"
          },
          this.context
        );
        return context ? JSON.stringify({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: context } }) : "";
      }
      case "subagent-start": {
        const context = this.engine.onSessionStart({ scope, workspaceDirs: cwd ? [cwd] : [] }, this.context);
        return context ? JSON.stringify({ hookSpecificOutput: { hookEventName: "SubagentStart", additionalContext: context } }) : "";
      }
      case "pre-edit": {
        const file = nonEmptyString(toolInput?.file_path) ?? nonEmptyString(toolInput?.notebook_path);
        if (!file) return "";
        const { deny, reason, context } = this.engine.onPreEdit({ scope, files: [file], cwd: base }, this.context);
        if (!deny) {
          return context ? JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", additionalContext: context } }) : "";
        }
        return JSON.stringify({
          hookSpecificOutput: {
            hookEventName: "PreToolUse",
            permissionDecision: "deny",
            permissionDecisionReason: reason
          }
        });
      }
      case "pre-shell": {
        const command = nonEmptyString(toolInput?.command);
        if (toolName && SHELL_TOOLS2.has(toolName) && command) {
          this.engine.onPreShell({ scope, command, toolUseId: nonEmptyString(input.tool_use_id), cwd: base });
        }
        return "";
      }
      case "shell-denied": {
        this.engine.onShellDenied({ scope, toolUseId: nonEmptyString(input.tool_use_id) });
        return "";
      }
      case "post-read":
      case "post-failure": {
        const failed = event === "post-failure";
        const isShell = toolName !== null && SHELL_TOOLS2.has(toolName);
        if (failed && !isShell) return "";
        if (!isShell) {
          const search2 = toolName === "Grep";
          const files = search2 ? grepReadFiles(toolInput ?? {}, input.tool_response, base) : [nonEmptyString(toolInput?.file_path)].filter((f) => f !== null);
          const context2 = this.engine.onPostRead({ scope, files, search: search2, cwd: base }, this.context);
          return context2 ? JSON.stringify({ hookSpecificOutput: { hookEventName: "PostToolUse", additionalContext: context2 } }) : "";
        }
        const { block, notes, briefing } = this.engine.onShellCall(
          {
            scope,
            toolUseId: nonEmptyString(input.tool_use_id),
            // A backgroundTaskId marks a command still running, whether asked for (run_in_background) or moved there by
            // Claude Code (past its timeout, or to deliver a message). A failed call is not running.
            taskId: failed ? null : backgroundTaskId(input.tool_response),
            command: nonEmptyString(toolInput?.command) ?? "",
            shellKind: toolName === "PowerShell" ? "powershell" : "posix",
            // A failed `&&` chain still names the files a search in it printed.
            output: failed ? failedShellOutput(input) : shellStdout(input.tool_response),
            // It showed nothing whole either: a `chochin show` that failed (not found, say) marks no record known.
            failed,
            // PostToolUseFailure takes no decision, so only PostToolUse's shell message blocks.
            blocks: !failed,
            globstar: shellGlobstar(this.env.SHELL),
            cwd: base
          },
          this.context
        );
        if (failed) {
          const text = [notes, block, briefing].filter(Boolean).join("\n");
          return text ? JSON.stringify({ hookSpecificOutput: { hookEventName: "PostToolUseFailure", additionalContext: text } }) : "";
        }
        const context = [notes, briefing].filter(Boolean).join("\n");
        const out = {};
        if (block) Object.assign(out, { decision: "block", reason: block });
        if (context) out.hookSpecificOutput = { hookEventName: "PostToolUse", additionalContext: context };
        return Object.keys(out).length > 0 ? JSON.stringify(out) : "";
      }
      case "stop": {
        const promptId = nonEmptyString(input.prompt_id);
        const { block, reason } = this.engine.onStop(
          {
            scope,
            workspaceDirs: cwd ? [cwd] : [],
            // Set after any Stop hook's block, not only chochin's.
            alreadyContinuing: Boolean(input.stop_hook_active),
            stopTurnKey: promptId && scope.sessionKey ? promptId : void 0,
            runningTasks: runningTaskIds(input.background_tasks)
          },
          this.context
        );
        return block ? JSON.stringify({ decision: "block", reason }) : "";
      }
      default:
        return this.noop(event);
    }
  }
};

// src/hooks/adapters/index.ts
var HOOK_EVENTS = [
  "session-start",
  "subagent-start",
  "pre-edit",
  "pre-shell",
  "post-read",
  "post-failure",
  "shell-denied",
  "pre-invocation",
  "stop"
];
var ADAPTER_REGISTRY = {
  claude: (store) => new ClaudeAdapter({ store }),
  agy: (store) => new AgyAdapter({ store })
};
var HARNESS_NAMES = Object.keys(ADAPTER_REGISTRY);
var DEFAULT_HARNESS = "claude";
function isHarnessName(value) {
  return Object.hasOwn(ADAPTER_REGISTRY, value);
}
function isHookEvent(value) {
  return HOOK_EVENTS.includes(value);
}
function createHarnessAdapter(name, store) {
  return ADAPTER_REGISTRY[name](store);
}

// src/cli/commands.ts
import { readFileSync as readFileSync9, realpathSync as realpathSync6 } from "node:fs";
import { join as join20, resolve as resolvePath2 } from "node:path";
import { parseArgs } from "node:util";

// src/cli/init.ts
import { existsSync as existsSync13, mkdirSync as mkdirSync6, writeFileSync as writeFileSync5 } from "node:fs";
import { dirname as dirname7, join as join19, relative as relative5 } from "node:path";
var MARKETPLACE = { name: "chochin", repo: "chikipipiki/chochin" };
var INSTALL_HELP = "Install guide: https://github.com/chikipipiki/chochin#installation";
var CONFIG_TEMPLATE = `# chochin: architecture decision records kept in this repo.
# Every setting is optional. Each is commented out, showing its default, or an example where it has none.

# Where the records and tag vocabulary live.
# records: ${DEFAULT_RECORDS}
# tags: ${DEFAULT_TAGS}

# The word in the pointers code leaves to a record: \`// ADR <slug>: why\`.
# marker: ADR

# Folders, files or globs whose markers and comments chochin ignores, such as generated code.
# skip: [test/, generated/, "packages/*/fixtures/"]

# The long-comment check at the end of an agent's turn; the block being present turns it on.
# comments:
#   rule: docs/comment-rule.md   # prose on how to classify a flagged comment
#   max-lines: 2                 # a block longer than this is flagged
#   near: 13                     # also flag blocks within this many lines of a change
#   why-tag: "WHY:"              # a block starting with it is a kept local why
#   exempt: [TODO]               # comment starts that never count (API docs, shebangs and tool directives never do)

# How hooks brief agents on the records for what they read and edit.
# briefing:
#   broad-files: ${BRIEFING_DEFAULTS.broadFiles}              # a record whose scope matches more tracked files is broad
#   broad-on-read: ${BRIEFING_DEFAULTS.broadOnRead}          # broad records after a read: all, keywords, or skip (edit pause still catches skipped ones)
#   mass-change: ${BRIEFING_DEFAULTS.massChange}              # a shell call that changed more files is told in one line, no records
`;
var TAGS_TEMPLATE = `# The tag vocabulary. Each tag says what it covers and the words that find it; chochin search
# matches those words, so name them the way people ask. Add tags with: chochin tags add <name> --covers "..." --keywords a,b
#
# api:
#   covers: HTTP endpoints, their requests and responses
#   keywords:
#     - endpoint
#     - route
`;
function writeNew(root, file, content) {
  if (existsSync13(join19(root, file))) return `kept ${file} (exists)`;
  mkdirSync6(dirname7(join19(root, file)), { recursive: true });
  writeFileSync5(join19(root, file), content);
  return `wrote ${file}`;
}
function init(root) {
  const done = [writeNew(root, CONFIG_FILE, CONFIG_TEMPLATE)];
  config(root);
  done.push(writeNew(root, tagsFile(root), TAGS_TEMPLATE));
  return [...done.map((line) => `  ${line}`), "", ...lintSummary(root)];
}
var NEXT_STEPS = [
  "Next:",
  `  Claude Code: claude plugin marketplace add ${MARKETPLACE.repo} && claude plugin install chochin@${MARKETPLACE.name}`,
  `  Antigravity (agy): agy plugin install https://github.com/${MARKETPLACE.repo}/tree/main/plugins/chochin (${INSTALL_HELP})`,
  "  CI: run `npx chochin lint --base origin/<base branch>` on every pull request (GitHub Actions: `--base origin/${{ github.base_ref || github.event.repository.default_branch }}`, checkout with fetch-depth: 0)."
];
function repoList(cwd) {
  const below = reposUnder(cwd, 2, (path) => existsSync13(join19(path, ".git"))).sort();
  const entries = below.map((root) => ({
    root,
    label: toPosix(relative5(cwd, root))
  }));
  let holding = null;
  try {
    holding = repoRoot(cwd);
  } catch {
  }
  if (holding) entries.push({ root: holding, label: toPosix(relative5(cwd, holding)) || "." });
  const width = Math.max(0, ...entries.map((e) => e.label.length));
  const number = String(entries.length).length;
  return entries.map((e, i) => {
    const status = existsSync13(join19(e.root, CONFIG_FILE)) ? "uses chochin" : "not set up";
    const line = `${String(i + 1).padStart(number)}. ${e.label.padEnd(width)}  ${status}`;
    return e.root === holding ? `${line}  (this folder's repo)` : line;
  });
}
function lintSummary(root) {
  const { errors } = lint(root);
  if (errors.length === 0) return ["chochin lint passes."];
  const byFolder = /* @__PURE__ */ new Map();
  for (const e of errors) {
    const slash = e.where.indexOf("/");
    const folder = slash < 0 ? e.where : e.where.slice(0, slash + 1);
    byFolder.set(folder, [...byFolder.get(folder) ?? [], e]);
  }
  const lines = [`chochin lint finds ${errors.length} error(s), and the Stop hook blocks agents until they're fixed:`];
  for (const [folder, found] of byFolder) {
    if (found.length > 3) {
      lines.push(`  ${folder}  ${found.length} errors, such as ${found[0].where}: ${found[0].message}`);
    } else {
      found.forEach((e) => lines.push(`  ${e.where}: ${e.message}`));
    }
  }
  const isMarker = (e) => e.message.startsWith("marker names no record");
  if (errors.some(isMarker)) {
    lines.push(
      `Markers in fixtures or generated code: list their folders in ${CONFIG_FILE}, as in skip: [test/, generated/]. Then run chochin lint again.`
    );
  }
  if (!errors.every(isMarker)) {
    lines.push("Errors in the records themselves are fixed through the maintain skill.");
  }
  return lines;
}

// src/cli/commands.ts
function parseCommandArgs(args, options) {
  try {
    const parsed = parseArgs({ args: [...args], options, allowPositionals: true, strict: true });
    return { values: parsed.values, positionals: parsed.positionals };
  } catch (err) {
    throw new CliError(err instanceof Error ? err.message : String(err), 2);
  }
}
function resolveCwd(cwd) {
  try {
    return realpathSync6.native(cwd);
  } catch {
    throw new CliError(`working directory does not exist: ${cwd}`, 1);
  }
}
function locatePaths(cwd, paths) {
  const found = paths.map((p) => {
    const at = locate(cwd, p);
    if (!at) throw new CliError(`${p} isn't inside an ADR repo (no ${CONFIG_FILE} at its git root)`, 1);
    return at;
  });
  const root = found[0].root;
  if (found.some((at) => at.root !== root)) {
    throw new CliError("the paths are in different repos; run chochin once per repo", 2);
  }
  return { root, rels: found.map((at) => at.rel) };
}
function expectArgs(command, positionals, n) {
  if (positionals.length !== n) throw new CliError(`${command} takes ${n} argument(s)`, 2);
}
function standaloneCommand(options, handler) {
  return (command, args, io) => {
    const { values, positionals } = parseCommandArgs(args, options);
    const cwd = resolveCwd(io.cwd);
    return handler({ command, cwd, values, positionals, io });
  };
}
function repoCommand(options, handler, locatePositionals) {
  return (command, args, io) => {
    const { values, positionals } = parseCommandArgs(args, options);
    const cwd = resolveCwd(io.cwd);
    const located = locatePositionals?.(values, positionals) ? locatePaths(cwd, positionals) : null;
    const root = located?.root ?? findRoot(cwd);
    if (!root) {
      throw new CliError(`not inside an ADR repo (no ${CONFIG_FILE} at the git root); cd into one or pass -C <dir>`, 1);
    }
    return handler({ command, cwd, root, locatedRels: located?.rels ?? null, values, positionals, io });
  };
}
var STANDALONE_COMMANDS = {
  repos: standaloneCommand({}, ({ cwd, positionals, io }) => {
    if (positionals.length > 0) throw new CliError("repos takes no arguments", 2);
    const lines = repoList(cwd);
    if (lines.length === 0) throw new CliError("No git repo in this folder or the two levels below it", 1);
    lines.forEach((line) => io.out(line));
    return 0;
  }),
  init: standaloneCommand({}, ({ cwd, positionals, io }) => {
    let dirs = positionals;
    if (dirs.length === 0) {
      try {
        dirs = [repoRoot(cwd)];
      } catch {
        throw new CliError("chochin init runs inside a git repo", 1);
      }
    }
    const roots = [];
    const outside = [];
    for (const dir of dirs) {
      try {
        roots.push(repoRoot(resolvePath2(cwd, dir)));
      } catch {
        outside.push(dir);
      }
    }
    if (outside.length > 0) {
      throw new CliError(`Not inside a git repo, so nothing was set up: ${outside.join(", ")}`, 1);
    }
    for (const root of new Set(roots)) {
      io.out(`Setting up chochin in ${root}:`);
      init(root).forEach((line) => io.out(line));
      io.out("");
    }
    NEXT_STEPS.forEach((line) => io.out(line));
    return 0;
  })
};
var SEARCH_SHOWN = 10;
var NEW_FLOOR = 1 / 3;
var REPO_COMMANDS = {
  list: repoCommand(
    { tag: { type: "string", multiple: true }, status: { type: "string" } },
    ({ command, root, values, positionals, io }) => {
      expectArgs(command, positionals, 0);
      Vocabulary.load(root).assertKnown(values.tag ?? []);
      const records = new RecordRepository(root).loadAll();
      list(records, { tags: values.tag, status: values.status }).forEach((r) => io.out(formatLine(r)));
      return 0;
    }
  ),
  search: repoCommand(
    { tag: { type: "string", multiple: true }, status: { type: "string" }, all: { type: "boolean" } },
    ({ root, values, positionals, io }) => {
      if (positionals.length === 0) throw new CliError("search needs text", 2);
      const vocab = Vocabulary.load(root);
      vocab.assertKnown(values.tag ?? []);
      const filter = { tags: values.tag, status: values.status };
      const text = positionals.join(" ");
      const records = new RecordRepository(root).loadAll();
      const found = search(records, text, filter, vocab);
      if (found.length === 0) io.out("No records match.");
      const shown = values.all ? found : found.slice(0, SEARCH_SHOWN);
      for (const { record, viaTags } of shown) {
        io.out(formatLine(record) + (viaTags.length > 0 ? `  (via tag ${viaTags.join(", ")})` : ""));
      }
      if (shown.length < found.length) {
        const dirs = (io.dirArgs ?? []).map((d) => ` -C ${d}`).join("");
        const flags = [
          ...(values.tag ?? []).map((t) => ` --tag ${t}`),
          values.status !== void 0 ? ` --status ${values.status}` : ""
        ].join("");
        io.out(`\u2026 and ${found.length - shown.length} more: chochin${dirs} search ${text}${flags} --all`);
      }
      const missed = vocab.nonKeywords(text);
      if (missed.length > 0) {
        io.out(
          `Not keywords: ${missed.join(", ")}. If you then find the record one of them meant (a hook briefing, a marker, another search), add it to that record's tag: chochin tags edit <tag> --add <word>`
        );
      }
      return 0;
    }
  ),
  for: repoCommand(
    { diff: { type: "string" }, markdown: { type: "boolean" }, "link-base": { type: "string" } },
    ({ command, root, locatedRels, values, positionals, io }) => {
      const records = new RecordRepository(root).loadAll();
      if (values.markdown && values.diff === void 0) throw new CliError("--markdown needs --diff <ref>", 2);
      if (values["link-base"] !== void 0 && !values.markdown) {
        throw new CliError("--link-base needs --markdown", 2);
      }
      let result;
      if (values.diff !== void 0) {
        expectArgs(command, positionals, 0);
        result = applicableToDiff(root, records, values.diff);
        if (values.markdown) {
          const changed = changedRecords(root, records, values.diff);
          formatMarkdown(changed, result, values["link-base"]).forEach((line) => io.out(line));
          return 0;
        }
      } else {
        if (positionals.length === 0) throw new CliError("for needs paths or --diff <ref>", 2);
        result = applicableTo(root, records, expandPaths(locatedRels ?? [], listFiles(root)));
      }
      formatApplicable(result).forEach((line) => io.out(line));
      return 0;
    },
    (values, positionals) => positionals.length > 0 && values.diff === void 0
  ),
  show: repoCommand({}, ({ root, positionals, io }) => {
    if (positionals.length === 0) throw new CliError("show needs a slug", 2);
    const repo = new RecordRepository(root);
    positionals.forEach((slug, i) => {
      const record = repo.find(slug);
      if (!record) {
        throw new CliError(
          `no record named ${slug}; chochin search <what it's about> finds records by what they say`,
          1
        );
      }
      if (i > 0) io.out("");
      io.out(`${record.file}:`);
      io.out(readFileSync9(join20(root, record.file), "utf8").trimEnd());
    });
    return 0;
  }),
  refs: repoCommand({}, ({ command, root, positionals, io }) => {
    expectArgs(command, positionals, 1);
    refs(root, positionals[0]).forEach((m) => io.out(`${m.file}:${m.line}  ${m.text}`));
    return 0;
  }),
  new: repoCommand(
    { tags: { type: "string" }, status: { type: "string" }, supersedes: { type: "string" } },
    ({ command, root, values, positionals, io }) => {
      expectArgs(command, positionals, 1);
      if (values.tags !== void 0) {
        throw new CliError(
          "new doesn't take --tags: write the record, then chochin set <slug> --tags, which ranks the tags against it",
          2
        );
      }
      const repo = new RecordRepository(root);
      const words = positionals[0].split("-").filter((w) => w.length > 2 && !GENERIC_WORDS.has(w));
      const found = search(repo.loadAll(), words.join(" "), {}, Vocabulary.load(root)).filter((m) => m.share >= NEW_FLOOR).slice(0, 5);
      const file = repo.create(positionals[0], {
        status: values.status,
        supersedes: values.supersedes,
        today: io.today
      });
      io.out(file);
      if (found.length > 0) {
        io.out("Records that may already cover this; use or supersede one rather than add a second:");
        found.forEach(({ record }) => io.out(`  ${formatLine(record)}`));
      }
      return 0;
    }
  ),
  supersede: repoCommand({}, ({ command, root, positionals, io }) => {
    expectArgs(command, positionals, 2);
    new RecordRepository(root).supersede(positionals[0], positionals[1]);
    io.out(`${positionals[0]} is now superseded by ${positionals[1]}`);
    return 0;
  }),
  set: repoCommand(
    {
      tags: { type: "string" },
      scope: { type: "string", multiple: true },
      exemplar: { type: "string", multiple: true },
      "no-exemplars": { type: "boolean" }
    },
    ({ command, cwd, root, values, positionals, io }) => {
      if (positionals.length > 1 && (values.scope || values.exemplar)) {
        throw new CliError("--scope and --exemplar take one value each: repeat the flag for every glob or exemplar", 1);
      }
      expectArgs(command, positionals, 1);
      const repo = new RecordRepository(root);
      let vocab;
      let record;
      if (values.tags !== void 0) {
        const records = repo.loadAll();
        record = records.find((r) => r.slug === positionals[0]);
        if (record) {
          vocab = Vocabulary.load(root);
          io.out(`Tags ranked for ${record.slug}, by the words of theirs it uses:`);
          vocab.formatSuggestions(vocab.suggest(record, records)).forEach((line) => io.out(`  ${line}`));
        }
      }
      const { fields, warnings } = repo.setFields(cwd, positionals[0], {
        tags: values.tags,
        scope: values.scope,
        exemplar: values.exemplar,
        noExemplars: values["no-exemplars"],
        vocab,
        record
      });
      warnings.forEach((w) => io.err(`warn: ${w}`));
      io.out(`${positionals[0]}: set ${fields.join(", ")}`);
      return 0;
    }
  ),
  deprecate: repoCommand({ reason: { type: "string" } }, ({ command, root, values, positionals, io }) => {
    expectArgs(command, positionals, 1);
    new RecordRepository(root).deprecate(positionals[0], { reason: values.reason, today: io.today });
    io.out(`${positionals[0]} is now deprecated`);
    return 0;
  }),
  resolve: repoCommand({}, ({ command, root, positionals, io }) => {
    expectArgs(command, positionals, 1);
    new RecordRepository(root).resolve(positionals[0], { today: io.today });
    io.out(`${positionals[0]} is now accepted; write Decision, Why, Consequences and Reuse, then run lint`);
    return 0;
  }),
  lint: repoCommand({ base: { type: "string" } }, ({ command, root, values, positionals, io }) => {
    expectArgs(command, positionals, 0);
    const { errors, warnings, records } = lint(root, { base: values.base });
    errors.forEach((f) => io.err(`error  ${f.where}: ${f.message}`));
    warnings.forEach((f) => io.err(`warn   ${f.where}: ${f.message}`));
    io.out(`${records} record(s): ${errors.length} error(s), ${warnings.length} warning(s)`);
    return errors.length > 0 ? 1 : 0;
  }),
  comments: repoCommand(
    { diff: { type: "string" }, why: { type: "boolean" } },
    ({ command, root, locatedRels, values, positionals, io }) => {
      let blocks;
      if (values.why) {
        if (values.diff !== void 0) throw new CliError("comments takes --diff or --why, not both", 2);
        blocks = whyComments(longComments(root, listFiles(root), 1), positionals.join(" "), commentSettings(root).whyTag);
      } else if (values.diff !== void 0) {
        expectArgs(command, positionals, 0);
        blocks = changedComments(root, values.diff);
      } else {
        const files = listFiles(root);
        blocks = longComments(root, locatedRels ? expandPaths(locatedRels, files) : files);
      }
      blocks.forEach((b) => io.out(formatBlock(b)));
      return 0;
    },
    (values, positionals) => positionals.length > 0 && values.diff === void 0 && !values.why
  ),
  "tags list": repoCommand({}, ({ command, root, positionals, io }) => {
    expectArgs(command, positionals, 0);
    const vocab = Vocabulary.load(root);
    vocab.errors.forEach((e) => io.err(e));
    const usage = tagUsage(new RecordRepository(root).loadAll());
    for (const t of vocab.tags.values()) {
      io.out(`${t.name}  [${usage.get(t.name) ?? 0}]  ${t.covers}  (keywords: ${t.keywords.join(", ")})`);
    }
    return vocab.errors.length > 0 ? 1 : 0;
  }),
  "tags suggest": repoCommand({}, ({ command, root, positionals, io }) => {
    expectArgs(command, positionals, 1);
    const records = new RecordRepository(root).loadAll();
    const record = records.find((r) => r.slug === positionals[0]);
    if (!record) throw new CliError(`no record named ${positionals[0]}`, 1);
    const vocab = Vocabulary.load(root);
    vocab.formatSuggestions(vocab.suggest(record, records)).forEach((line) => io.out(line));
    return 0;
  }),
  "tags add": repoCommand(
    { covers: { type: "string" }, keywords: { type: "string" } },
    ({ command, root, values, positionals, io }) => {
      expectArgs(command, positionals, 1);
      const notes = Vocabulary.load(root).add(positionals[0], {
        covers: values.covers,
        keywords: values.keywords
      });
      io.out(`added tag ${positionals[0]}`);
      notes.forEach((n) => io.out(`  note: ${n}`));
      return 0;
    }
  ),
  "tags edit": repoCommand(
    { covers: { type: "string" }, add: { type: "string" }, remove: { type: "string" } },
    ({ command, root, values, positionals, io }) => {
      expectArgs(command, positionals, 1);
      const notes = Vocabulary.load(root).edit(positionals[0], {
        covers: values.covers,
        add: values.add,
        remove: values.remove
      });
      io.out(`edited tag ${positionals[0]}`);
      notes.forEach((n) => io.out(`  note: ${n}`));
      return 0;
    }
  ),
  "tags merge": repoCommand({}, ({ command, root, positionals, io }) => {
    expectArgs(command, positionals, 2);
    const { retagged, renamed } = new RecordRepository(root).mergeTag(positionals[0], positionals[1]);
    io.out(
      `${renamed ? "renamed" : "merged"} ${positionals[0]} into ${positionals[1]}; ${retagged} record(s) retagged`
    );
    return 0;
  }),
  "tags remove": repoCommand({}, ({ command, root, positionals, io }) => {
    expectArgs(command, positionals, 1);
    new RecordRepository(root).removeTag(positionals[0]);
    io.out(`removed tag ${positionals[0]}`);
    return 0;
  })
};
function isStandaloneCommand(name) {
  return Object.prototype.hasOwnProperty.call(STANDALONE_COMMANDS, name);
}
function isRepoCommand(name) {
  return Object.prototype.hasOwnProperty.call(REPO_COMMANDS, name);
}
function isCommand(name) {
  return isStandaloneCommand(name) || isRepoCommand(name);
}
function dispatch(command, args, io) {
  if (isStandaloneCommand(command)) {
    return STANDALONE_COMMANDS[command](command, args, io);
  }
  return REPO_COMMANDS[command](command, args, io);
}

// src/cli/index.ts
var USAGE2 = renderUsage(HOOK_EVENTS, HARNESS_NAMES, DEFAULT_HARNESS);
function errorMessage(err) {
  return err instanceof Error ? err.message : String(err);
}
function isExistingDirectory(path) {
  try {
    return statSync10(path).isDirectory();
  } catch {
    return false;
  }
}
function run(argv, io) {
  if (argv[0] === "-C") {
    if (!argv[1]) {
      io.err(`-C needs an existing directory

${USAGE2}`);
      return 2;
    }
    const dir = resolvePath3(io.cwd, argv[1]);
    if (!isExistingDirectory(dir)) {
      io.err(`-C needs an existing directory

${USAGE2}`);
      return 2;
    }
    return run(argv.slice(2), { ...io, cwd: dir, dirArgs: [...io.dirArgs ?? [], argv[1]] });
  }
  let [command, ...rest] = argv;
  if (command === "tags") {
    const sub = rest[0] === void 0 || rest[0].startsWith("-") ? "list" : rest.shift();
    command = `tags ${sub ?? "list"}`;
  }
  if (!command) {
    io.err(USAGE2);
    return 2;
  }
  if (command === "help" || command === "--help" || command === "-h") {
    io.out(USAGE2);
    return 0;
  }
  if (!isCommand(command)) {
    io.err(`Unknown command: ${command}

${USAGE2}`);
    return 2;
  }
  try {
    return dispatch(command, rest, io);
  } catch (err) {
    if (err instanceof CliError) {
      io.err(err.exitCode === 2 ? `${err.message}

${USAGE2}` : err.message);
      return err.exitCode;
    }
    throw err;
  }
}
function runHookCli(hookArgs) {
  let event = "";
  let harness = DEFAULT_HARNESS;
  try {
    const parsed = parseArgs2({
      args: [...hookArgs],
      options: { harness: { type: "string", default: DEFAULT_HARNESS } },
      allowPositionals: true,
      strict: true
    });
    event = parsed.positionals[0] ?? "";
    harness = typeof parsed.values.harness === "string" ? parsed.values.harness : DEFAULT_HARNESS;
  } catch (err) {
    process.stderr.write(`${errorMessage(err)}
`);
    process.exitCode = 1;
    return;
  }
  if (!isHookEvent(event)) {
    process.stderr.write(`Unknown hook "${event}"; expected one of: ${HOOK_EVENTS.join(", ")}
`);
    process.exitCode = 1;
    return;
  }
  if (!isHarnessName(harness)) {
    process.stderr.write(`Unknown harness "${harness}"; expected one of: ${HARNESS_NAMES.join(", ")}
`);
    process.exitCode = 1;
    return;
  }
  createHarnessAdapter(harness).runFromStdin(event);
}
function isMain() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync7.native(process.argv[1]) === realpathSync7.native(fileURLToPath2(import.meta.url));
  } catch {
    return false;
  }
}
if (isMain()) {
  const args = process.argv.slice(2);
  if (args[0] !== "hook") {
    process.exitCode = run(args, {
      cwd: process.cwd(),
      out: (line) => process.stdout.write(line + "\n"),
      err: (line) => process.stderr.write(line + "\n")
    });
  } else {
    runHookCli(args.slice(1));
  }
}
export {
  run
};
