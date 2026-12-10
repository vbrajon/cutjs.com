// BENCHMARK: correctness and speed of cut against other libs, on the cases of cutest.js
// bun cutest.bench.js             per lib, per function, and the cases where cut disagrees with the majority
// bun cutest.bench.js Date.plus   also every result and timing of the functions matching the filter
// Correctness: a result is right when most libs return it, cut counting for one voter
// Speed: time per call against cut, on the cases where both return the same result
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { packages, tests } from "./cutest.js"

// ADAPTERS: "Type.fn" → (...cut arguments) => () => result, or SKIP when the lib has no equivalent for these arguments
// Only the returned call is timed, not the translation of the arguments
const SKIP = Symbol("skip")
const direct = (fn) => (...args) => () => fn(...args) // prettier-ignore
const all = (fns) => Object.fromEntries(Object.entries(fns).map(([k, fn]) => [k, direct(fn)]))
// cut shortcut: nothing | "key" | (v) => … → fn(data, accessor)
const keyed =
  (fn) =>
  (data, k, ...rest) => {
    const by = k === undefined ? (v) => v : typeof k === "function" ? k : typeof k === "string" && /^\w+$/.test(k) ? (v) => v[k] : SKIP
    return by === SKIP ? SKIP : () => fn(data, by, ...rest)
  }
// cut sort keys: nothing | "key" | "-key" | (v) => … | [keys] → fn(arr, [{ by, desc }])
const sorted = (fn) => (arr, k) => {
  const keys = [].concat(k === undefined ? (v) => v : k).map((k) => {
    if (typeof k === "function" && k.length === 1) return { by: k, desc: false }
    const [, desc, key] = (typeof k === "string" && /^(-?)(\w+)$/.exec(k)) || []
    return key ? { by: (v) => v[key], desc: !!desc } : SKIP
  })
  return keys.includes(SKIP) ? SKIP : fn(arr, keys)
}
const orders = (keys) => [keys.map((k) => k.by), keys.map((k) => (k.desc ? "desc" : "asc"))]
// cut case name: nothing | "title" | "camel" | "-" → the lib function with that meaning
const cased =
  (fns) =>
  (str, name = "title", ...rest) => {
    const fn = fns[{ lowercase: "lower", uppercase: "upper", "-": "kebab", dash: "kebab", _: "snake", underscore: "snake" }[name] || name]
    return fn && !rest.length ? () => fn(str) : SKIP
  }
// cut date format: nothing → iso(date), "long" | "long, short" | ", short" → style(date, { dateStyle, timeStyle }, locale)
const styled =
  (iso, style) =>
  (date, format, locale = "en") => {
    if (!format) return iso ? () => iso(date) : SKIP
    const [, dateStyle, timeStyle] = (typeof format === "string" && /^(full|long|medium|short)?(?:, (full|long|medium|short))?$/.exec(format)) || []
    return dateStyle || timeStyle ? style(date, { dateStyle, timeStyle }, locale) : SKIP
  }
const LOCALIZED = { "long,": "LL", "short,": "L", "long,short": "LLL", ",short": "LT" } // dayjs and moment
// cut duration: { months: -1 } | "1d" | "1 day" | "year" → { unit: n } when the string names one unit
const UNITS = { y: "years", year: "years", Q: "quarters", quarter: "quarters", mo: "months", month: "months", w: "weeks", week: "weeks", d: "days", day: "days", h: "hours", hour: "hours", m: "minutes", minute: "minutes", s: "seconds", second: "seconds", ms: "milliseconds", millisecond: "milliseconds" }
const duration = (fn) => (date, v) => {
  if (typeof v !== "string") return v && typeof v === "object" ? fn(date, v) : SKIP
  const [, n = 1, unit] = /^(\d+)? ?(\w+)$/.exec(v) || []
  const name = UNITS[unit] || UNITS[unit?.replace(/s$/, "")]
  return name ? fn(date, { [name]: +n }) : SKIP
}
// cut unit: "year" | "month" | "week" | "day" | "quarter" → the lib function for that unit, weeks starting on Monday
const unit = (fns) => (date, name) => (fns[name] ? () => fns[name](date) : SKIP)
const noOffset = (fn) => (date, offset) => (offset === undefined ? () => fn(date) : SKIP)

const dir = mkdtempSync(join(tmpdir(), "cutest-bench-"))
function branch(file) {
  writeFileSync(join(dir, file), Bun.spawnSync(["git", "show", `origin/ts-split:${file}`]).stdout)
  return join(dir, file)
}
const libs = {
  cut: async () => all(await packages[0].import()),
  "cut@ts-split": async () => all(await packages[0].import("ts-split", branch("cut.js"))),
  "cut-strict@ts-split": async () => {
    const s = await import(branch("cut-strict.ts"))
    return {
      ...all(Object.fromEntries(Object.entries(s).map(([k, fn]) => [k.replace("_", "."), fn]))),
      "Object.map": keyed(s.Object_map),
      "Object.filter": keyed(s.Object_filter),
      "Object.find": keyed(s.Object_find),
      "Object.findIndex": keyed(s.Object_findIndex),
      "Array.map": keyed(s.Array_map),
      "Array.filter": keyed(s.Array_filter),
      "Array.find": keyed(s.Array_find),
      "Array.findIndex": keyed(s.Array_findIndex),
      "Array.group": keyed((arr, by) => s.Array_group(arr, (v) => String(by(v)))),
      "Array.sort": sorted((arr, keys) => (arr.every((v) => typeof keys[0].by(v) === "string" || typeof keys[0].by(v) === "number") ? () => s.Array_sort(arr, ...keys) : SKIP)),
      "Array.unique": keyed(s.Array_unique),
      "Array.sum": keyed(s.Array_sum),
      "Array.mean": keyed(s.Array_mean),
      "Array.median": keyed(s.Array_median),
      "Array.min": keyed(s.Array_min),
      "Array.max": keyed(s.Array_max),
      "String.format": (str, ...args) => (args.every((v) => typeof v === "string" || typeof v === "number") ? () => s.String_format(str, ...args) : SKIP),
      "Number.format": (num, str, options) => (str !== null && typeof str === "object" ? SKIP : () => s.Number_format(num, str, options)),
    }
  },
  vanilla: async () => {
    const { Temporal } = await import("@js-temporal/polyfill")
    return {
      "Object.keys": direct(Object.keys),
      "Object.values": direct(Object.values),
      "Object.entries": direct(Object.entries),
      "Array.fromEntries": direct(Object.fromEntries),
      "Object.map": keyed((obj, fn) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, fn(v, k, obj)]))),
      "Object.filter": keyed((obj, fn) => Object.fromEntries(Object.entries(obj).filter(([k, v]) => fn(v, k, obj)))),
      "Object.find": keyed((obj, fn) => obj[Object.keys(obj).find((k, i, ks) => fn(obj[k], k, obj, i, ks))]),
      "Object.findIndex": keyed((obj, fn) => Object.keys(obj).find((k, i, ks) => fn(obj[k], k, obj, i, ks))),
      "Array.map": keyed((arr, fn) => arr.map(fn)),
      "Array.filter": keyed((arr, fn) => arr.filter(fn)),
      "Array.find": keyed((arr, fn) => arr.find(fn)),
      "Array.findIndex": keyed((arr, fn) => arr.findIndex(fn)),
      "Array.reduce": (arr, fn, base) => () => arr.reduce(fn, base),
      "Array.group": keyed((arr, fn) => Object.groupBy(arr, fn)),
      "Array.sort": (arr, k) => (k === undefined ? () => arr.toSorted() : SKIP),
      "Array.unique": (arr, k) => (k === undefined ? () => [...new Set(arr)] : SKIP),
      "Array.min": (arr, k) => (k === undefined ? () => Math.min(...arr) : SKIP),
      "Array.max": (arr, k) => (k === undefined ? () => Math.max(...arr) : SKIP),
      "Number.format": (num, format, options) => {
        if (format === undefined) return () => num.toLocaleString("en")
        if (format === "%") return () => num.toLocaleString("en", { style: "percent" })
        if (/^[A-Z]{3}$/.test(format)) return () => num.toLocaleString("en", { style: "currency", currency: format })
        if (/^[a-z]{2}(-[A-Z]{2})?$/.test(format)) return () => num.toLocaleString(format, options)
        return SKIP
      },
      "Date.format": styled(null, (date, style, locale) => () => date.toLocaleString(locale, style)),
      "Date.getWeek": (date) => () => Temporal.PlainDate.from({ year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() }).weekOfYear,
    }
  },
  "lodash-es": async () => {
    const _ = await import("lodash-es")
    // lodash reads "key" and "a.b" itself; its arrays and objects mean "matches", which cut does not
    const iteratee = (fn) => (data, k) => (k === undefined || typeof k === "function" || typeof k === "string" ? () => fn(data, k) : SKIP)
    return {
      "Generic.equal": direct(_.isEqual),
      "Generic.access": (obj, path) => (typeof path === "string" || path instanceof Array ? () => _.get(obj, path) : SKIP),
      "Object.keys": direct(_.keys),
      "Object.values": direct(_.values),
      "Object.entries": direct(_.toPairs),
      "Array.fromEntries": direct(_.fromPairs),
      "Object.map": iteratee(_.mapValues),
      "Object.filter": iteratee(_.pickBy),
      "Object.find": iteratee(_.find),
      "Object.findIndex": iteratee(_.findKey),
      "Object.reduce": direct(_.reduce),
      "Array.map": iteratee(_.map),
      "Array.filter": iteratee(_.filter),
      "Array.find": iteratee(_.find),
      "Array.findIndex": iteratee(_.findIndex),
      "Array.reduce": direct(_.reduce),
      "Array.group": iteratee(_.groupBy),
      "Array.sort": sorted((arr, keys) => () => _.orderBy(arr, ...orders(keys))),
      "Array.unique": iteratee(_.uniqBy),
      "Array.sum": iteratee(_.sumBy),
      "Array.mean": iteratee(_.meanBy),
      "Array.min": iteratee(_.minBy),
      "Array.max": iteratee(_.maxBy),
      "String.words": direct(_.words),
      "String.format": cased({ lower: _.toLower, upper: _.toUpper, capitalize: _.capitalize, cap: _.upperFirst, kebab: _.kebabCase, snake: _.snakeCase, camel: _.camelCase, title: _.startCase }),
      "RegExp.escape": (re) => () => RegExp(_.escapeRegExp(re.source)),
    }
  },
  "es-toolkit": async () => {
    const t = await import("es-toolkit")
    return {
      "Generic.equal": direct(t.isEqual),
      "Object.map": keyed(t.mapValues),
      "Object.filter": keyed(t.pickBy),
      "Object.findIndex": keyed(t.findKey),
      "Array.group": keyed(t.groupBy),
      "Array.sort": sorted((arr, keys) => () => t.orderBy(arr, ...orders(keys))),
      "Array.unique": keyed(t.uniqBy),
      "Array.sum": keyed(t.sumBy),
      "Array.mean": keyed(t.meanBy),
      "Array.median": keyed(t.medianBy),
      "Array.min": keyed(t.minBy),
      "Array.max": keyed(t.maxBy),
      "String.words": direct(t.words),
      "String.format": cased({ capitalize: t.capitalize, cap: t.upperFirst, kebab: t.kebabCase, snake: t.snakeCase, camel: t.camelCase, pascal: t.pascalCase, title: t.startCase }),
      "RegExp.escape": (re) => () => RegExp(t.escapeRegExp(re.source)),
    }
  },
  ramda: async () => {
    const R = await import("ramda")
    return {
      "Generic.equal": direct(R.equals),
      "Generic.access": (obj, path) => (path instanceof Array ? () => R.path(path, obj) : SKIP),
      "Object.keys": direct(R.keys),
      "Object.values": direct(R.values),
      "Object.entries": direct(R.toPairs),
      "Array.fromEntries": direct(R.fromPairs),
      "Object.map": keyed((obj, fn) => R.map(fn, obj)),
      "Object.filter": keyed((obj, fn) => R.filter(fn, obj)),
      "Array.map": keyed((arr, fn) => R.map(fn, arr)),
      "Array.filter": keyed((arr, fn) => R.filter(fn, arr)),
      "Array.find": keyed((arr, fn) => R.find(fn, arr)),
      "Array.findIndex": keyed((arr, fn) => R.findIndex(fn, arr)),
      "Array.reduce": (arr, fn, base) => () => R.reduce(fn, base, arr),
      "Array.group": keyed((arr, fn) => R.groupBy(fn, arr)),
      "Array.sort": sorted((arr, keys) => () => R.sortWith(keys.map((k) => (k.desc ? R.descend : R.ascend)(k.by)), arr)), // prettier-ignore
      "Array.unique": keyed((arr, fn) => R.uniqBy(fn, arr)),
      "Array.sum": keyed((arr, fn) => R.sum(R.map(fn, arr))),
      "Array.mean": keyed((arr, fn) => R.mean(R.map(fn, arr))),
      "Array.median": keyed((arr, fn) => R.median(R.map(fn, arr))),
    }
  },
  "d3-array": async () => {
    const d3 = await import("d3-array")
    return {
      "Array.group": keyed((arr, fn) => Object.fromEntries(d3.group(arr, fn))),
      "Array.sort": sorted((arr, keys) => (keys.some((k) => k.desc) ? SKIP : () => d3.sort(arr, ...keys.map((k) => k.by)))),
      "Array.sum": keyed(d3.sum),
      "Array.mean": keyed(d3.mean),
      "Array.median": keyed(d3.median),
      "Array.min": keyed(d3.least),
      "Array.max": keyed(d3.greatest),
    }
  },
  "change-case": async () => {
    const c = await import("change-case")
    return { "String.format": cased({ kebab: c.kebabCase, snake: c.snakeCase, camel: c.camelCase, pascal: c.pascalCase, title: c.capitalCase }) }
  },
  "date-fns": async () => {
    const f = await import("date-fns")
    const P = { full: "PPPP", long: "PPP", medium: "PP", short: "P" }
    const p = { full: "pppp", long: "ppp", medium: "pp", short: "p" }
    return {
      "Date.format": styled(f.formatISO, (date, style, locale) => (locale === "en" ? () => f.format(date, (P[style.dateStyle] || "") + (p[style.timeStyle] || "")) : SKIP)),
      "Date.plus": duration((date, d) => (d.quarters ? SKIP : () => f.add(date, d))),
      "Date.minus": duration((date, d) => (d.quarters ? SKIP : () => f.sub(date, d))),
      "Date.start": unit({ year: f.startOfYear, quarter: f.startOfQuarter, month: f.startOfMonth, week: f.startOfISOWeek, day: f.startOfDay }),
      "Date.end": unit({ year: f.endOfYear, quarter: f.endOfQuarter, month: f.endOfMonth, week: f.endOfISOWeek, day: f.endOfDay }),
      "Date.getWeek": direct(f.getISOWeek),
      "Date.getQuarter": direct(f.getQuarter),
      "Date.getLastDate": direct(f.getDaysInMonth),
      "Date.getTimezone": noOffset((date) => f.format(date, "xxx")),
      "Date.relative": (date, base) => () => f.formatDistanceStrict(date, base, { addSuffix: true }),
    }
  },
  dayjs: async () => {
    const dayjs = (await import("dayjs")).default
    for (const plugin of ["isoWeek", "quarterOfYear", "relativeTime", "localizedFormat", "duration"]) dayjs.extend((await import(`dayjs/plugin/${plugin}.js`)).default)
    const week = (name) => (name === "week" ? "isoWeek" : name)
    return {
      "Date.format": styled(
        (date) => dayjs(date).format(),
        (date, style, locale) => (locale === "en" && LOCALIZED[[style.dateStyle, style.timeStyle]] ? () => dayjs(date).format(LOCALIZED[[style.dateStyle, style.timeStyle]]) : SKIP),
      ),
      "Date.plus": duration((date, d) => () => Object.entries(d).reduce((acc, [name, n]) => acc.add(n, name), dayjs(date)).toDate()), // prettier-ignore
      "Date.minus": duration((date, d) => () => Object.entries(d).reduce((acc, [name, n]) => acc.subtract(n, name), dayjs(date)).toDate()), // prettier-ignore
      "Date.start": (date, name) => () => dayjs(date).startOf(week(name)).toDate(),
      "Date.end": (date, name) => () => dayjs(date).endOf(week(name)).toDate(),
      "Date.getWeek": (date) => () => dayjs(date).isoWeek(),
      "Date.getQuarter": (date) => () => dayjs(date).quarter(),
      "Date.getLastDate": (date) => () => dayjs(date).daysInMonth(),
      "Date.getTimezone": noOffset((date) => dayjs(date).format("Z")),
      "Date.relative": (date, base) => () => dayjs(date).from(base),
      "Number.duration": (num, format) => (format === undefined ? () => dayjs.duration(num).humanize() : SKIP),
    }
  },
  moment: async () => {
    const moment = (await import("moment")).default
    const week = (name) => (name === "week" ? "isoWeek" : name)
    return {
      "Date.format": styled(
        (date) => moment(date).format(),
        (date, style, locale) => (locale === "en" && LOCALIZED[[style.dateStyle, style.timeStyle]] ? () => moment(date).format(LOCALIZED[[style.dateStyle, style.timeStyle]]) : SKIP),
      ),
      "Date.plus": duration((date, d) => () => moment(date).add(d).toDate()),
      "Date.minus": duration((date, d) => () => moment(date).subtract(d).toDate()),
      "Date.start": (date, name) => () => moment(date).startOf(week(name)).toDate(),
      "Date.end": (date, name) => () => moment(date).endOf(week(name)).toDate(),
      "Date.getWeek": (date) => () => moment(date).isoWeek(),
      "Date.getQuarter": (date) => () => moment(date).quarter(),
      "Date.getLastDate": (date) => () => moment(date).daysInMonth(),
      "Date.getTimezone": noOffset((date) => moment(date).format("Z")),
      "Date.relative": (date, base) => () => moment(date).from(base),
      "Number.duration": (num, format) => (format === undefined ? () => moment.duration(num).humanize() : SKIP),
    }
  },
  luxon: async () => {
    const { DateTime } = await import("luxon")
    const L = DateTime.fromJSDate
    return {
      "Date.format": styled(
        (date) => L(date).toISO({ suppressMilliseconds: true }),
        (date, style, locale) => () => L(date).setLocale(locale).toLocaleString(style),
      ),
      "Date.plus": duration((date, d) => () => L(date).plus(d).toJSDate()),
      "Date.minus": duration((date, d) => () => L(date).minus(d).toJSDate()),
      "Date.start": (date, name) => () => L(date).startOf(name).toJSDate(),
      "Date.end": (date, name) => () => L(date).endOf(name).toJSDate(),
      "Date.getWeek": (date) => () => L(date).weekNumber,
      "Date.getQuarter": (date) => () => L(date).quarter,
      "Date.getLastDate": (date) => () => L(date).daysInMonth,
      "Date.getTimezone": noOffset((date) => L(date).toFormat("ZZ")),
      "Date.relative": (date, base) => () => L(date).toRelative({ base: L(base) }),
    }
  },
  tempo: async () => {
    const t = await import("@formkit/tempo")
    const add = { years: t.addYear, months: t.addMonth, days: t.addDay, hours: t.addHour, minutes: t.addMinute, seconds: t.addSecond }
    const shift = (sign) => duration((date, d) => (Object.keys(d).every((name) => add[name]) ? () => Object.entries(d).reduce((acc, [name, n]) => add[name](acc, sign * n), date) : SKIP)) // prettier-ignore
    return {
      "Date.format": styled(null, (date, style, locale) => () => t.format(date, style.timeStyle ? { date: style.dateStyle, time: style.timeStyle } : style.dateStyle, locale)),
      "Date.plus": shift(1),
      "Date.minus": shift(-1),
      "Date.start": unit({ year: t.yearStart, month: t.monthStart, week: (date) => t.weekStart(date, 1), day: t.dayStart }),
      "Date.end": unit({ year: t.yearEnd, month: t.monthEnd, week: (date) => t.weekEnd(date, 1), day: t.dayEnd }),
      "Date.getLastDate": direct(t.monthDays),
    }
  },
  "chrono-node": async () => {
    const chrono = await import("chrono-node")
    return { "Date.parse": (from, str) => () => chrono.parseDate(str, from) }
  },
  "d3-format": async () => {
    const { format } = await import("d3-format")
    const spec = { "0.00": ".2f", "%": ".0%", $: "$,.2f", "$#,##0.00": "$,.2f", E: ".0e", "+": "+", 1: ".1s", 2: ".2s" }
    return { "Number.format": (num, f) => (Object.hasOwn(spec, f) ? () => format(spec[f])(num) : SKIP) }
  },
  numeral: async () => {
    const numeral = (await import("numeral")).default
    const spec = { "0.00": "0.00", "%": "0%", $: "$0,0.00", "$#,##0.00": "$0,0.00", E: "0e+0" }
    return { "Number.format": (num, f) => (Object.hasOwn(spec, f) ? () => numeral(num).format(spec[f]) : SKIP) }
  },
  numfmt: async () => {
    const { format } = await import("numfmt")
    const spec = { "%": "0%", $: "$#,##0.00", E: "0E+0" }
    // Patterns made of 0 and # are numfmt's own language: they go through as they are
    return { "Number.format": (num, f) => (Object.hasOwn(spec, f) || (typeof f === "string" && /^(?=.*[0#])[-+$0#,.E%]+$/.test(f)) ? () => format(spec[f] || f, num) : SKIP) }
  },
  ms: async () => {
    const ms = (await import("ms")).default
    return {
      "Number.duration": (num, format) => (format === undefined ? () => ms(num, { long: true }) : format === "short" ? () => ms(num) : SKIP),
      "String.duration": direct(ms),
    }
  },
  "parse-duration": async () => ({ "String.duration": direct((await import("parse-duration")).default) }),
}

// RUN
const adapters = {}
for (const lib in libs) adapters[lib] = await libs[lib]()
rmSync(dir, { recursive: true })

function clone(v) {
  if (v instanceof Array) return v.map(clone)
  if (v instanceof Date) return new Date(v)
  if (v && Object.getPrototypeOf(v) === Object.prototype) return Object.fromEntries(Object.entries(v).map(([k, v]) => [k, clone(v)]))
  return v
}
// Time per call in ns over n calls, each on its own copy of the arguments
let sink // keeps every result alive, so that the engine cannot drop a call whose result is unused
function batch(adapter, args, n) {
  const calls = Array.from({ length: n }, () => adapter(...clone(args)))
  const results = new Array(n)
  const start = Bun.nanoseconds()
  for (let i = 0; i < n; i++) results[i] = calls[i]()
  const elapsed = Bun.nanoseconds() - start
  sink = results
  return elapsed / n
}
const same = (a, b) => "value" in a && "value" in b && Bun.deepEquals(a.value, b.value) // a lib that throws agrees with nobody
const show = (run, length = 80) => ("error" in run ? `throws ${run.error}` : Bun.inspect(run.value)).replace(/\s+/g, " ").slice(0, length)

const cases = tests.filter((t) => t instanceof Array).map((t) => ({ name: t[0], label: t[0], args: t.slice(1, -1) }))
// The cases of cutest.js are tiny: these show how each lib behaves on 10 000 rows
const rows = Array.from({ length: 1e4 }, (v, i) => ({ id: i, age: (i * 7919) % 90, city: ["Paris", "London", "Tokyo"][i % 3] }))
const ages = Object.fromEntries(rows.map((v) => [v.id, v.age]))
const scale = [["Array.sort", rows.map((v) => v.age)], ["Array.sort", rows, "age"], ["Array.sort", rows, ["city", "-age"]], ["Array.group", rows, "city"], ["Array.unique", rows, "id"], ["Array.unique", rows, "city"], ["Array.sum", rows, "age"], ["Array.mean", rows, "age"], ["Array.median", rows, "age"], ["Array.min", rows, "age"], ["Array.max", rows, "age"], ["Array.map", rows, "age"], ["Array.filter", rows, (v) => v.age > 60], ["Array.find", rows, (v) => v.id === 9999], ["Object.map", ages, (v) => v * 2], ["Object.filter", ages, (v) => v > 60]] // prettier-ignore
for (const [name, ...args] of scale) cases.push({ name, label: `${name} 10k`, args })
const filter = process.argv[2]
const records = []
for (const c of cases.filter((c) => c.name.includes(filter || ""))) {
  const runs = {}
  for (const lib in adapters) {
    const call = adapters[lib][c.name] ? adapters[lib][c.name](...clone(c.args)) : SKIP
    if (call === SKIP) continue
    try {
      runs[lib] = { value: call() }
    } catch (error) {
      runs[lib] = { error: error.message }
    }
  }
  // Best of 7 rounds of at least 0.5ms, the libs taking turns so that a slow moment of the machine hits them all
  const timed = Object.keys(runs).filter((lib) => "value" in runs[lib])
  for (const lib of timed) {
    runs[lib].n = 1
    while (runs[lib].n < 1 << 14 && batch(adapters[lib][c.name], c.args, runs[lib].n) * runs[lib].n < 5e5) runs[lib].n *= 2
    runs[lib].ns = Infinity
  }
  for (let round = 0; round < 7; round++) for (const lib of timed) runs[lib].ns = Math.min(runs[lib].ns, batch(adapters[lib][c.name], c.args, runs[lib].n))
  // Majority among the voters: one vote per lib, the branches of cut do not vote
  const groups = []
  for (const lib in runs) if (!lib.includes("@")) (groups.find((group) => same(runs[group[0]], runs[lib])) || groups[groups.push([]) - 1]).push(lib)
  groups.sort((a, b) => b.length - a.length)
  const majority = groups[0].length > 1 && groups[0].length > groups.flat().length / 2 ? groups[0] : null
  for (const lib in runs) {
    runs[lib].agree = majority ? same(runs[lib], runs[majority[0]]) : null
    records.push({ name: c.label, lib, agree: runs[lib].agree, ratio: "ns" in runs[lib] && "ns" in runs.cut && same(runs[lib], runs.cut) ? runs[lib].ns / runs.cut.ns : null })
  }
  const disagrees = majority && !majority.includes("cut")
  if (!filter && !disagrees) continue
  console.log(`${c.label}(${c.args.map((value) => show({ value })).join(", ")})`)
  if (filter) for (const lib in runs) console.log(`  ${lib.padEnd(20)} ${{ true: "✓", false: "✗", null: " " }[runs[lib].agree]} ${show(runs[lib]).padEnd(82)} ${"ns" in runs[lib] ? (runs[lib].ns / 1000).toPrecision(3) + "µs" : ""}`)
  else console.log(`  cut → ${show(runs.cut, 300)}\n  ${majority.join(", ")} → ${show(runs[majority[0]], 300)}`)
}

function summary(records) {
  const voted = records.filter((r) => r.agree !== null)
  const ratios = records.filter((r) => r.ratio)
  return { cases: records.length, majority: voted.length, agree: voted.filter((r) => r.agree).length, time: ratios.length ? `×${Math.exp(ratios.reduce((acc, r) => acc + Math.log(r.ratio), 0) / ratios.length).toPrecision(2)}` : "" }
}
const names = [...new Set(records.map((r) => r.name))]
for (const name of names) {
  const cells = Object.keys(adapters).flatMap((lib) => {
    const s = summary(records.filter((r) => r.name === name && r.lib === lib))
    return s.cases ? [`${lib} ${s.agree}/${s.majority} ${s.time}`] : []
  })
  console.log(`${name.padEnd(22)} ${cells.join(" · ")}`)
}
console.table(
  Object.fromEntries(
    Object.keys(adapters).map((lib) => {
      const own = records.filter((r) => r.lib === lib)
      return [lib, { functions: new Set(own.map((r) => r.name)).size, ...summary(own) }]
    }),
  ),
)
console.log("majority: cases where most libs return the same result · agree: among those, cases where the lib returns it · time: against cut on the cases with the same result, ×0.5 is twice as fast")
