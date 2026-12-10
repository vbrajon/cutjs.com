/*! cutjs v2026.02.08 | MIT | github.com/vbrajon/cutjs */
export const TIMES = [
  { name: "millisecond", ms: 1, token: "S", getter: "Milliseconds", pad: 3, aliases: ["ms", "msec", "msecs"] },
  { name: "second", ms: 1000, token: "s", getter: "Seconds", pad: 2, aliases: ["s", "sec", "secs"] },
  { name: "minute", ms: 1000 * 60, token: "m", getter: "Minutes", pad: 2, aliases: ["m", "min", "mins"] },
  { name: "hour", ms: 1000 * 60 * 60, token: "h", getter: "Hours", pad: 2, aliases: ["h", "hr", "hrs"] },
  { name: "day", ms: 1000 * 60 * 60 * 24, token: "D", getter: "Date", pad: 2, aliases: ["d"] },
  { name: "week", ms: 1000 * 60 * 60 * 24 * 7, token: "W", getter: "Week", pad: 2, aliases: ["w"] },
  { name: "month", ms: 1000 * 60 * 60 * 24 * 30, token: "M", getter: "Month", pad: 2, aliases: ["mo"] },
  { name: "quarter", ms: 1000 * 60 * 60 * 24 * 30 * 3, token: "Q", getter: "Quarter", pad: 2, aliases: ["q"] },
  { name: "year", ms: 1000 * 60 * 60 * 24 * 365, token: "Y", getter: "FullYear", pad: 4, aliases: ["y", "yr", "yrs"] },
  { name: "timezone", token: "Z", getter: "Timezone" },
]
TIMES.forEach((t) => {
  TIMES[t.name.toUpperCase()] = t.ms
  t.regex = RegExp(`${t.token}+`, "g")
  if (!t.ms) return
  if (t.name === "week") {
    t["+"] = (d, n) => d.setDate(d.getDate() + n * 7)
    t["-"] = (d, n) => d.setDate(d.getDate() - n * 7)
    t["<"] = (d) => (d.setDate(d.getDate() - ((d.getDay() + 6) % 7)), d.setHours(0, 0, 0, 0))
    t[">"] = (d) => (d.setDate(d.getDate() + ((7 - d.getDay()) % 7)), d.setHours(23, 59, 59, 999))
    return
  }
  if (t.name === "quarter") {
    t["+"] = (d, n) => d.setMonth(d.getMonth() + n * 3)
    t["-"] = (d, n) => d.setMonth(d.getMonth() - n * 3)
    t["<"] = (d) => (d.setMonth(Math.floor(d.getMonth() / 3) * 3, 1), d.setHours(0, 0, 0, 0))
    t[">"] = (d) => (d.setMonth(Math.ceil((d.getMonth() + 1) / 3) * 3, 0), d.setHours(23, 59, 59, 999))
    return
  }
  t["+"] = (d, n) => d[`set${t.getter}`](d[`get${t.getter}`]() + n)
  t["-"] = (d, n) => d[`set${t.getter}`](d[`get${t.getter}`]() - n)
  t["<"] = { year: (d) => (d.setMonth(0, 1), d.setHours(0, 0, 0, 0)), month: (d) => (d.setDate(1), d.setHours(0, 0, 0, 0)), day: (d) => d.setHours(0, 0, 0, 0), hour: (d) => d.setMinutes(0, 0, 0), minute: (d) => d.setSeconds(0, 0), second: (d) => d.setMilliseconds(0) }[t.name]
  t[">"] = { year: (d) => (d.setMonth(12, 0), d.setHours(23, 59, 59, 999)), month: (d) => (d.setMonth(d.getMonth() + 1, 0), d.setHours(23, 59, 59, 999)), day: (d) => d.setHours(23, 59, 59, 999), hour: (d) => d.setMinutes(59, 59, 999), minute: (d) => d.setSeconds(59, 999), second: (d) => d.setMilliseconds(999) }[t.name]
})
export const DURATION_MAP = TIMES.reduce((acc, t) => (t.ms && [t.name, t.name + "s", ...t.aliases].forEach((k) => (acc[k] = t)), acc), {})
export const DURATION_KEYS = Object.keys(DURATION_MAP).sort((a, b) => b.length - a.length)
export const DURATION_REGEX = RegExp(`(-?\\d*\\.?\\d+)\\s*(${DURATION_KEYS.join("|")})`, "gi")
export const TIMES_REGEX = RegExp(`(?<![\\w])(${TIMES.flatMap((t) => (t.ms ? [t.name] : [])).join("|")})s?\\b`, "gi")
export const NUMBER_REGEX = /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:-?(one|two|three|four|five|six|seven|eight|nine))?\b/gi
export const NUMBER_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 }
export const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"]
export const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"]
export const DAY_REGEX = RegExp(`(${DAYS.join("|")})`, "i")
export const MONTH_REGEX = RegExp(`(${MONTHS.join("|")})`, "i")
export const ORDINAL_REGEX = /(\d+)(st|nd|rd|th)/i
export const TIMEZONES = { UTC: "+00:00", GMT: "+00:00", EST: "-05:00", EDT: "-04:00", CST: "-06:00", CDT: "-05:00", MST: "-07:00", MDT: "-06:00", PST: "-08:00", PDT: "-07:00", CET: "+01:00", CEST: "+02:00", EET: "+02:00", EEST: "+03:00" }
export const TIME_REGEX = RegExp(`(\\d+):?(\\d+)?:?(\\d+)?(am|pm)?\\s*(${Object.keys(TIMEZONES).join("|")})?`, "i")
export const { compare } = new Intl.Collator(undefined, { numeric: true })
export function access(obj, path) {
  if (obj == null || path == null) return obj
  if (path instanceof Function) return path(obj)
  if (typeof path !== "object" && Object.hasOwn(obj, path)) return obj[path]
  if (typeof path === "string") return access(obj, access.dotpath(path))
  if (path instanceof Array) return path.reduce((a, p) => (a && typeof p !== "object" && a[p] != null ? a[p] : undefined), obj)
  if (path instanceof Object) return Object.entries(path).reduce((a, [k, v]) => ((a[k] = access(obj, v)), a), {})
}
access.dotpath = Function_memoize((str) => str.split(/(?:\.|\[["']?([^\]"']*)["']?\])/).filter((x) => x))
export function equal(a, b) {
  if (a === b) return true
  if (a == null || b == null) return false
  if (a.constructor !== b.constructor) return false
  if (a instanceof Map || a instanceof Set) {
    if (a.size !== b.size) return false
    const ae = [...a]
    const be = [...b]
    const used = new Set()
    return ae.every((v) => {
      const i = be.findIndex((v2, j) => !used.has(j) && equal(v, v2))
      return i !== -1 && (used.add(i), true)
    })
  }
  if (a instanceof Array) {
    if (a.length !== b.length) return false
    for (let i = 0; i < a.length; i++) {
      if (i in a !== i in b) return false
      if (!equal(a[i], b[i])) return false
    }
    return true
  }
  if (Object.prototype.toString.call(a).slice(8, -1) === "Object") {
    if (Object.keys(a).length !== Object.keys(b).length) return false
    return Object.keys(a).every((k) => Object.hasOwn(b, k) && equal(a[k], b[k]))
  }
  if (a instanceof Date) return Object.is(+a, +b)
  return a.toString() === b.toString()
}
export function is(a, b) {
  if (arguments.length === 1) {
    if (Number.isNaN(a)) return "NaN"
    if (!a || !a.constructor) return Object.prototype.toString.call(a).slice(8, -1)
    if (a[Symbol.asyncIterator] || (a[Symbol.iterator] && (a.constructor === Object || typeof a.next === "function"))) return "Iterator"
    if (a instanceof Function) return (window[a.name] === a && a.name) || "Function"
    return a.constructor.name
  }
  return is(a) === is(b)
}
export function Function_decorate(fn, wrapper) {
  if (!wrapper || fn.wrapper === wrapper) return fn
  function decorated(...args) {
    return decorated.wrapper(decorated.fn, ...args)
  }
  decorated.fn = fn
  decorated.wrapper = wrapper
  return decorated
}
export function Function_memoize(fn, hash = JSON.stringify, max = Infinity) {
  function memoized(...args) {
    const key = hash(args)
    if (!Object.hasOwn(memoized.cache, key)) {
      if (isFinite(max) && Object.keys(memoized.cache).length >= max) memoized.cache = {}
      memoized.cache[key] = fn(...args)
    }
    return memoized.cache[key]
  }
  memoized.cache = {}
  return memoized
}
export function Date_getWeek(date) {
  const soy = new Date(date.getFullYear(), 0, 1)
  const doy = Math.floor((+date - +soy) / TIMES.DAY) + 1
  const dow = date.getDay() || 7
  return Math.floor((10 + doy - dow) / 7) || Date_getWeek(new Date(date.getFullYear(), 0, 0))
}
export function Date_getQuarter(date) {
  return Math.ceil((date.getMonth() + 1) / 3)
}
export function Date_getLastDate(date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
}
export function Date_getTimezone(date, offset = date.getTimezoneOffset()) {
  return `${offset > 0 ? "-" : "+"}${`0${~~Math.abs(offset / 60)}`.slice(-2)}:${`0${Math.abs(offset % 60)}`.slice(-2)}`
}
export function Date_setTimezone(date, timezone) {
  if (timezone == null) return date
  if (TIMEZONES[timezone]) timezone = TIMEZONES[timezone]
  const offset = typeof timezone === "number" ? -timezone : +timezone.slice(0, 3) * 60 + +timezone.slice(4)
  return new Date(+date - (date.getTimezoneOffset() + offset) * 60 * 1000)
}
// Format String, Number, Date
export function String_words(str) {
  return str
    .replace(/[^\p{L}\d]/gu, " ")
    .replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2")
    .replace(/(\p{L})(\d)/gu, "$1 $2")
    .replace(/(\d)(\p{L})/gu, "$1 $2")
    .split(" ")
    .filter((x) => x)
}
export function String_format(str, ...args) {
  if (!args.length) args[0] = "title"
  if (["lower", "lowercase"].includes(args[0])) return str.toLowerCase()
  if (["upper", "uppercase"].includes(args[0])) return str.toUpperCase()
  if (["cap", "capitalize"].includes(args[0])) return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase()
  if (["-", "dash"].includes(args[0])) args[0] = "kebab"
  if (["_", "underscore"].includes(args[0])) args[0] = "snake"
  if (["title", "pascal", "camel", "kebab", "snake"].includes(args[0])) {
    if (args[0] === "camel") return String_format(str, "pascal").replace(/./, (c) => c.toLowerCase())
    let words = String_words(str).map((v) => v.toLowerCase())
    if (["title", "pascal"].includes(args[0])) words = words.map((v) => v.replace(/./, (c) => c.toUpperCase()))
    const sep = { kebab: "-", snake: "_", pascal: "" }[args[0]] ?? " "
    return words.join(sep)
  }
  let i = 0
  let fn = (m) => access(args, m)
  if (typeof args[0] === "object") fn = (m) => access(args[0], m)
  if (typeof args[0] === "function") fn = args.shift()
  return str.replace(/\{[^{}]*\}/g, (m) => String(fn(m.slice(1, -1) || i, i++)).replace(/^(null|undefined)$/, ""))
}
export function Number_format(num, str = "", options = { locale: "en" }) {
  if (typeof num === "bigint") num = Number(num)
  if (isNaN(num)) return "-"
  if (typeof str === "number") return num.toExponential(str === 0 ? 0 : str - 1).replace(/([+-\d.]+)e([+-\d]+)/, (m, n, e) => +`${n}e${e - Math.floor(e / 3) * 3}` + (["mµnpfazyrq", "kMGTPEZYRQ"][+(e > 0)].split("")[Math.abs(Math.floor(e / 3)) - 1] || ""))
  options = Number_format.options(str, options)
  return options.format.format(num).replace(/E(-?)(\d)$/i, (m, s, n) => `E${s || options.notationPlus}${`0`.repeat(Math.max(0, options.notationZero - n.length))}${n}`)
}
// prettier-ignore
Number_format.options = Function_memoize((str, options) => {
  options = { ...options }
  str = str.replace(/(?<![a-z])e(\+?)(0*)$/gi, (m, p, z) => (((options.notation = "scientific"), (options.notationPlus = p), (options.notationZero = z?.length ?? 0)), ""))
  str = str.replace(/[+]/g, () => ((options.signDisplay = "always"), ""))
  str = str.replace(/[%]/g, () => ((options.style = "percent"), ""))
  const currencies = Number_format.currencies()
  str = str.replace(RegExp(`(${Object.keys(currencies).join("|").replace(/\$/g, "\\$")})`), (m) => ((options.style = "currency"), (options.currency = currencies[m]), ""))
  str = str.replace(/[a-z]{2,3}(-[a-z]{2,4})?(-[a-z0-9]{2,3})?/i, (m) => (Intl.NumberFormat.supportedLocalesOf(m).length ? ((options.locale = m), "") : m))
  str = str.replace(/\s/g, "")
  const separators = str.match(/[^0#]/g)
  const [thousandPart, decimalPart = ""] = separators ? str.split(separators.at(-1)) : ["", str]
  options.minimumIntegerDigits = thousandPart.match(/0/g)?.length
  options.minimumFractionDigits = str.endsWith(".") ? 0 : decimalPart.match(/0/g)?.length
  options.maximumFractionDigits = str.endsWith(".") ? 0 : decimalPart.match(/[0#]/g)?.length
  options.format = new Intl.NumberFormat(options.locale, options)
  return options
}, JSON.stringify, 1000)
Number_format.currencies = Function_memoize(() => Intl.supportedValuesOf("currency").reduce((acc, k) => ((acc[new Intl.NumberFormat("en", { style: "currency", currency: k }).format(0).split(/\s?0/)[0]] = acc[k] = k), acc), {}))
export function Date_format(date, format, locale = "en") {
  if (!format) format = "YYYY-MM-DDThh:mm:ssZ"
  if (isNaN(date.getTime())) return "-"
  const parts = format.split(",").map((v) => v.trim())
  if (parts.some((v) => ["full", "long", "medium", "short"].includes(v))) return Date_format.intl(locale, { dateStyle: parts[0] || undefined, timeStyle: parts[1] }).format(date)
  if (parts.some((v) => ["year", "month", "weekday", "day", "hour", "minute", "second"].includes(v))) {
    const options = {}
    if (parts.includes("year")) options.year = "numeric"
    if (parts.includes("month")) options.month = "long"
    if (parts.includes("weekday")) options.weekday = "long"
    if (parts.includes("day")) options.day = "numeric"
    if (parts.includes("hour")) options.hour = "2-digit"
    if (parts.includes("minute")) options.minute = "2-digit"
    if (parts.includes("second")) options.second = "2-digit"
    return Date_format.intl(locale, options).format(date)
  }
  return TIMES.reduce((str, { token, getter, pad = 2, regex }) => {
    return str.replace(regex, (m) => {
      if (token === "Z") return Date_getTimezone(date)
      if (token === "W") return `W${Date_getWeek(date)}`
      if (token === "Q") return `Q${Date_getQuarter(date)}`
      let int = date[`get${getter}`]()
      if (token === "M") int = int + 1
      if (m === "YY") return `${int}`.slice(-2)
      if (m.length > pad) return ("0".repeat(pad) + int).slice(-pad) + token
      if (m.length < `${int}`.length) return int
      return ("0".repeat(pad) + int).slice(-m.length)
    })
  }, format)
}
Date_format.intl = Function_memoize((locale, options) => new Intl.DateTimeFormat(locale, options), JSON.stringify, 1000)
// Parse & Modify Date
export function Number_duration(num, format) {
  if (!num) return ""
  const unit = TIMES.findLast((t) => t.ms && t.ms <= Math.abs(num) * 1.1)
  const n = Math.round(+num / +unit.ms)
  if (format === "short") return `${n}${unit.aliases[0]}`
  return `${n} ${unit.name}${Math.abs(n) > 1 ? "s" : ""}`
}
export function String_duration(str) {
  const matches = [...str.matchAll(DURATION_REGEX)]
  if (!matches.length) return +str || NaN
  return matches.reduce((total, match) => total + +match[1] * DURATION_MAP[match[2].toLowerCase()].ms, 0)
}
export function Date_relative(from, to = new Date()) {
  return Number_duration(+from - +to).replace(/^-?(.+)/, (m, d) => (m[0] === "-" ? `${d} ago` : `in ${d}`))
}
export function Date_parse(from, str) {
  if (/now/i.test(str) && !/from\s+now/.test(str)) return from
  str = str.replace(/today/i, () => ((from = Date_start(from, "day")), ""))
  str = str.replace(/tomorrow/i, "next day").replace(/yesterday/i, "last day")
  str = str.replace(NUMBER_REGEX, (match, tens, ones) => NUMBER_WORDS[match.toLowerCase()] || NUMBER_WORDS[tens.toLowerCase()] + (ones ? NUMBER_WORDS[ones.toLowerCase()] : 0))
  str = str.replace(MONTH_REGEX, (m) => ((from = Date_plus(Date_start(from, "year"), { months: MONTHS.indexOf(m.toLowerCase()) - (/last/.test(str) ? 12 : 0) })), ""))
  str = str.replace(DAY_REGEX, (m) => ((from = Date_plus(Date_start(from, "day"), { days: 1 + DAYS.indexOf(m.toLowerCase()) - (/last/.test(str) ? 7 : 0) })), ""))
  str = str.replace(ORDINAL_REGEX, (_, num) => ((from = Date_plus(Date_start(from, "day"), { days: num - 1 })), ""))
  str = str.replace(TIME_REGEX, (_, hours = 0, minutes = 0, seconds = 0, ampm, tz) => ((hours && minutes) || ampm ? ((from = Date_setTimezone(Date_plus(Date_start(from, "day"), { hours: +hours + (ampm === "pm" ? 12 : 0), minutes, seconds }), tz)), "") : _))
  return Date_modify(from, str, /(last|ago)/.test(str) ? "-" : "+")
}
export function Date_modify(date, options, sign) {
  if (!options || !sign) return date
  if (typeof options === "string") {
    const str = options
    options = {}
    for (const match of str.matchAll(TIMES_REGEX)) {
      options[`${match[1].toLowerCase()}s`] = 1
    }
    for (const match of str.matchAll(DURATION_REGEX)) {
      options[`${DURATION_MAP[match[2].toLowerCase()].name}s`] = +match[1]
    }
  }
  options = Object.fromEntries(Object.entries(options).map(([k, v]) => [k, Math.round(v)]))
  const d = new Date(date)
  TIMES.forEach((t) => options[`${t.name}s`] && t[sign]?.(d, options[`${t.name}s`]))
  if (["-", "+"].includes(sign) && date.getDate() !== d.getDate() && ["year", "month"].some((k) => options[`${k}s`]) && !["day", "hour", "minute", "second", "millisecond"].some((k) => options[`${k}s`])) d.setDate(0)
  if (sign === ">" && +d < +date) d.setTime(d.getTime() - (d.getTimezoneOffset() - date.getTimezoneOffset()) * 60000)
  return d
}
export function Date_plus(date, options) {
  return Date_modify(date, options, "+")
}
export function Date_minus(date, options) {
  return Date_modify(date, options, "-")
}
export function Date_start(date, options) {
  return Date_modify(date, options, "<")
}
export function Date_end(date, options) {
  return Date_modify(date, options, ">")
}
// Object & Array iteration
export const Object_keys = Object.keys
export const Object_values = Object.values
export const Object_entries = Object.entries
export const Array_fromEntries = Object.fromEntries
export function Object_map(obj, fn) {
  return Object.keys(obj).reduce((acc, k, i) => {
    acc[k] = fn(obj[k], k, i, obj)
    return acc
  }, {})
}
export function Object_reduce(obj, fn, base) {
  return Object.keys(obj).reduce((acc, k, i) => fn(acc, obj[k], k, i, obj), base)
}
export function Object_filter(obj, fn) {
  return Object.keys(obj).reduce((acc, k, i) => {
    if (fn(obj[k], k, i, obj)) acc[k] = obj[k]
    return acc
  }, {})
}
export function Object_find(obj, fn) {
  return obj[Object.keys(obj).find((k, i) => fn(obj[k], k, i, obj))]
}
// NOTE: This will return the "key" of the object and not an "index" number
export function Object_findIndex(obj, fn) {
  return Object.keys(obj).find((k, i) => fn(obj[k], k, i, obj))
}
export const Array_map = [].map
export const Array_reduce = [].reduce
export const Array_filter = [].filter
export const Array_find = [].find
export const Array_findIndex = [].findIndex
export function shortcut_map(fn, ...args) {
  const f = (fn) => {
    if (fn == null) return (x) => x
    if (fn instanceof Function) return fn
    if (fn instanceof Array) return (x) => fn.map((b) => access(x, b))
    return (x) => access(x, fn)
  }
  args[1] = f(args[1])
  return fn(...args)
}
export function shortcut_filter_find_findIndex(fn, ...args) {
  const f = (fn) => {
    if (fn == null) return (x) => x
    if (fn instanceof Function) return fn
    if (fn instanceof RegExp) return (x) => fn.test(x)
    if (fn instanceof Array) return (x) => fn.some((v) => f(v)(x))
    if (fn instanceof Object) return (x) => Object.keys(fn).every((k) => f(fn[k])(x[k]))
    return (x) => equal(x, fn) || access(x, fn)
  }
  args[1] = f(args[1])
  return fn(...args)
}
export const Array_sort = [].sort
export function Array_group(arr, keys) {
  keys = [].concat(keys)
  return arr.reduce((acc, v) => {
    keys.reduce((acc, k, i) => {
      const key = access(v, k)
      const last = i === keys.length - 1
      const hasKey = Object.hasOwn(acc, key)
      if (last) return hasKey ? acc[key].push(v) : (acc[key] = [v])
      return (acc[key] = hasKey ? acc[key] : {})
    }, acc)
    return acc
  }, {})
}
export function shortcut_sort(fn, ...args) {
  function defaultSort(a, b) {
    if (typeof a !== typeof b) return typeof a > typeof b ? 1 : -1
    if (typeof a === "number") return a === b ? 0 : a > b ? 1 : -1
    return compare(a, b)
  }
  function directedSort(p, desc = /^-/.test(p)) {
    p = `${p}`.replace(/^[+-]/, "")
    return (a, b) => defaultSort(access(a, p), access(b, p)) * +(!desc || -1)
  }
  function multiSort(fns) {
    return (a, b) => {
      for (const fn of fns) {
        const z = fn(a, b)
        if (z) return z
      }
    }
  }
  function f(fn) {
    if (fn == null) return defaultSort
    if (fn instanceof Array) return multiSort(fn.map(f))
    if (fn instanceof Function && fn.length === 1) return (x, y) => defaultSort(fn(x), fn(y))
    if (fn instanceof Function) return fn
    return directedSort(fn)
  }
  args[1] = f(args[1])
  return fn(...args)
}
// Utils
export function transform(obj, fn) {
  function inner(o, path) {
    if (!o || typeof o !== "object") return fn(o, path)
    const acc = Array.isArray(o) ? [] : {}
    for (const k in o) acc[k] = inner(o[k], path.concat(k))
    return acc
  }
  return inner(obj, [])
}
export function Array_unique(arr) {
  return [...new Set(arr)]
}
export function Array_min(arr) {
  return arr.length ? Math.min(...arr) : undefined
}
export function Array_max(arr) {
  return arr.length ? Math.max(...arr) : undefined
}
export function Array_sum(arr) {
  return arr.reduce((acc, v) => acc + v, 0)
}
export function Array_mean(arr) {
  return arr.reduce((acc, v) => acc + v, 0) / arr.length
}
export function Array_median(arr) {
  const mid = Math.floor(arr.length / 2)
  const nums = arr.slice().sort((a, b) => a - b)
  return arr.length % 2 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2
}
export function Function_promisify(fn) {
  return function promisified(...args) {
    return new Promise((resolve, reject) => fn(...args, (err, val) => (err ? reject(err) : resolve(val))))
  }
}
export function Function_partial(fn, ...outer) {
  function partial(...inner) {
    const args = outer.map((a) => (a === null ? inner.shift() : a)).concat(inner)
    return fn(...args)
  }
  partial.fn = fn
  return partial
}
export function Function_every(fn, ms = 0, repeat = Infinity, immediate = true) {
  if (immediate) fn()
  fn.id = setInterval(() => {
    if (--repeat > +immediate) return fn()
    const result = fn()
    fn.stop()
    fn.resolve?.(result)
  }, ms)
  fn.stop = function stop() {
    clearInterval(fn.id)
    delete fn.id
  }
  fn.then = (resolve) => (fn.resolve = resolve)
  return fn
}
export function Function_wait(fn, ms) {
  return Function_every(fn, ms, 1, false)
}
export function Function_debounce(fn, ms = 0) {
  return function debounced(...args) {
    clearTimeout(fn.id)
    fn.id = setTimeout(() => fn(...args), ms)
  }
}
export function Function_throttle(fn, ms = 0) {
  return function throttled(...args) {
    fn.next = function next() {
      delete fn.next
      fn.id = setTimeout(() => {
        delete fn.id
        if (fn.next) fn.next()
      }, ms)
      fn(...args)
    }
    if (fn.id) return
    fn.next()
  }
}
export function RegExp_escape(re) {
  return new RegExp(re.source.replace(/([\\/'*+?|()[\]{}.^$-])/g, "\\$1"), re.flags)
}
export function RegExp_replace(re, a, b) {
  return new RegExp(re.source.replace(a, b), re.flags)
}
export function RegExp_plus(re, flags) {
  return new RegExp(re.source, [...new Set(re.flags + flags)].sort().join(""))
}
export function RegExp_minus(re, flags) {
  return new RegExp(re.source, [...new Set(re.flags.replace(new RegExp(`[${flags}]`, "g"), ""))].sort().join(""))
}
export function shortcut_unique_min_max(fn, ...args) {
  if (args[1]) {
    const mapped = cut.map(...args)
    const result = fn(mapped)
    if (result instanceof Array) {
      const index = new Map() // first index of each value
      mapped.forEach((v, i) => index.has(v) || index.set(v, i))
      return result.map((v) => args[0][index.get(v)])
    }
    return args[0][mapped.indexOf(result)]
  }
  return fn(...args)
}
export function shortcut_sum_mean_median(fn, ...args) {
  if (args[1]) return fn(cut.map(...args))
  return fn(...args)
}
// Core
const exports = { Array_filter, Array_find, Array_findIndex, Array_fromEntries, Array_group, Array_map, Array_max, Array_mean, Array_median, Array_min, Array_reduce, Array_sort, Array_sum, Array_unique, Date_end, Date_format, Date_getLastDate, Date_getQuarter, Date_getTimezone, Date_getWeek, Date_minus, Date_modify, Date_parse, Date_plus, Date_relative, Date_setTimezone, Date_start, Function_debounce, Function_decorate, Function_every, Function_memoize, Function_partial, Function_promisify, Function_throttle, Function_wait, Number_duration, Number_format, Object_entries, Object_filter, Object_find, Object_findIndex, Object_keys, Object_map, Object_reduce, Object_values, RegExp_escape, RegExp_minus, RegExp_plus, RegExp_replace, String_duration, String_format, String_words, access, compare, equal, is, shortcut_filter_find_findIndex, shortcut_map, shortcut_sort, shortcut_sum_mean_median, shortcut_unique_min_max, transform }
const cut = { by: { name: exports, group: {}, constructor: {} } }
// "?proto" extends every prototype, "?proto=date,string,number" only those, "?proto=-object" all but Object; BigInt follows Number
const proto = new URL(import.meta.url).searchParams.get("proto")?.toLowerCase().split(",")
if (!globalThis.window) globalThis.window = globalThis
Object.entries(cut.by.name).forEach(([k, fn]) => {
  const parts = k.split("_")
  if (window[parts[0]] || parts[0] === "shortcut")
    return parts.slice(1).forEach((part) => {
      cut.by.group[part] ||= {}
      cut.by.group[part][parts[0]] = fn
      cut.by.constructor[parts[0]] ||= {}
      cut.by.constructor[parts[0]][part] = fn
    })
  cut[k] = fn
  cut.by.constructor.Generic ||= {}
  cut.by.constructor.Generic[k] = fn
  if (proto) window[k] = fn
})
Object.entries(cut.by.group).forEach(([k, fns]) => {
  const keys = Object.keys(fns).filter((k) => k !== "shortcut")
  if (!keys.length) throw new Error(`Dispatch: no implementations provided`)
  keys.forEach((k) => {
    const fn = fns[k]
    if (typeof fn !== "function") throw new Error(`Dispatch: implementation for ${k} is not a function`)
    if (window[k].prototype[fn.name] === fn) {
      fns.native = fn
      fns[k] = fn.call.bind(fn)
    }
  })
  if (fns.shortcut) keys.forEach((k) => (fns[k] = Function_decorate(fns[k], fns.shortcut)))
  if (fns.Number) keys.push("BigInt") && (fns.BigInt = fns.Number)
  const fn = function dispatch(...args) {
    const constructor = args[0]?.constructor?.name
    const fn = fns[constructor]
    if (!fn) throw new Error(`Dispatch: Unsupported constructor ${constructor}`)
    return fn(...args)
  }
  Object.assign(fn, fns)
  if (proto) {
    window.cut = cut
    window[k] = fn
    for (const cname of keys) {
      const name = cname.replace("BigInt", "Number").toLowerCase()
      if (proto.some((v) => /^\w/.test(v)) ? !proto.includes(name) : proto.includes(`-${name}`)) continue
      const constructor = window[cname]
      const fn = fns[cname]
      const native = constructor.prototype[k]
      Object.defineProperty(constructor.prototype, k, {
        writable: true,
        configurable: true,
        value: function (...args) {
          return fn(this, ...args)
        },
      })
      if (native && native === fns.native) constructor.prototype[k].native = native
    }
  }
  cut[k] = fn
})
export default cut
const { keys, values, entries, fromEntries, map, reduce, filter, find, findIndex, sort, group, unique, min, max, sum, mean, median, decorate, promisify, partial, memoize, every, wait, debounce, throttle, words, format, duration, relative, getWeek, getQuarter, getLastDate, getTimezone, setTimezone, parse, modify, plus, minus, start, end, escape, replace } = cut
export { keys, values, entries, fromEntries, map, reduce, filter, find, findIndex, sort, group, unique, min, max, sum, mean, median, decorate, promisify, partial, memoize, every, wait, debounce, throttle, words, format, duration, relative, getWeek, getQuarter, getLastDate, getTimezone, setTimezone, parse, modify, plus, minus, start, end, escape, replace }
