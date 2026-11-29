declare module "picomatch" {
  export interface PicomatchOptions {
    dot?: boolean
    nocase?: boolean
    basename?: boolean
    bash?: boolean
    capture?: boolean
    contains?: boolean
    cwd?: string
    debug?: boolean
    fastpaths?: boolean
    flags?: string
    format?: (value: string) => string
    ignore?: string | readonly string[]
    keepQuotes?: boolean
    literalBrackets?: boolean
    matchBase?: boolean
    maxLength?: number
    nobrace?: boolean
    nobracket?: boolean
    noextglob?: boolean
    noglobstar?: boolean
    nonegate?: boolean
    noquantifiers?: boolean
    posix?: boolean
    prepend?: string
    regex?: boolean
    strictBrackets?: boolean
    strictSlashes?: boolean
    unescape?: boolean
    windows?: boolean
  }

  export type Matcher = (input: string) => boolean

  export default function picomatch(glob: string | readonly string[], options?: PicomatchOptions): Matcher
}
