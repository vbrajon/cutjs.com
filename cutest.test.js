// TEST RUNNER
import { test, expect } from "bun:test"
import { copyFileSync, mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
process.env.TZ =
  process.env.TZ ||
  [
    "America/Santiago", // UTC-3
    "Atlantic/Azores", // UTC-1 with DST to UTC+0
    "Europe/Paris", // UTC+1 with DST to UTC+2
    "Asia/Karachi", // UTC+5
  ][Math.floor(Math.random() * 4)]
const { packages, tests } = await import("./cutest.js")

let name
let i = 0
// for (const file of files) {
//   const { packages, default: tests } = await import("./" + file)
for (const pkg of packages) {
  for (const version of pkg.versions) {
    const module = await pkg.import(version)
    for (const t of tests) {
      if (t instanceof Array) {
        i = name !== t[0] ? 1 : i + 1
        name = t[0].split(" - ")[0]
        const fn = module[name]
        if (!fn) continue // test.skip
        test(`${pkg.name} ${t[0]} #${i}`, async () => {
          const args = t.slice(1, -1)
          const result = await fn(...args)
          expect(result, stringify(t)).toEqual(t.at(-1))
        })
      } else {
        i = name !== t.name ? 1 : i + 1
        name = t.name.split(" - ")[0]
        const fn = module[name]
        if (!fn) continue // test.skip
        test(`${pkg.name} ${t.name} #${i}`, async () => {
          const result = await t.fn(module)
          expect(result, t.fn).toEqual(t.output)
        })
      }
    }
  }
}
function stringify(v) {
  if (Object.is(v, -0)) return "-0"
  if (v == null || typeof v === "number" || typeof v === "boolean") return String(v)
  if (typeof v === "bigint") return String(v) + "n"
  if (typeof v === "string") return JSON.stringify(v)
  if (v instanceof Date) return `new Date(${+v})`
  if (v instanceof RegExp) return v.toString()
  for (const constructor of [Array, BigInt, Boolean, Date, Error, Function, Number, Object, RegExp, String, Symbol]) {
    if (v === constructor) return `${constructor.name}`
  }
  for (const constructor of [ArrayBuffer, Date, Error, Map, Set, WeakMap, WeakSet]) {
    if (v instanceof constructor) return `new ${constructor.name}()`
    if (v === constructor) return `${constructor.name}`
  }
  const trim = code => code.split("\n").map((l, i, a) => i ? l.slice(Math.min(...a.slice(1).filter(l => l.trim()).map(l => l.match(/^\s*/)[0].length))) : l).join("\n") // prettier-ignore
  if (v instanceof Function) return trim(v.toString())
  if (v instanceof Array) return `[${v.map(stringify).join(",")}]`
  if (v[Symbol.iterator]) return "{ [Symbol.iterator]() {} }"
  if (v instanceof Object) return `{${Object.entries(v).map(([k, v]) => `${JSON.stringify(k)}:${stringify(v)}`).join(",")}}` // prettier-ignore
  return String(v)
}
// }

// PROTO TESTS
// "./cut.js?proto" patches prototypes, which breaks fast-check: it runs in a Worker, which has its own prototypes
async function proto(dir) {
  const { expect } = await import("bun:test")
  const { cutProto, tests, testsProto } = await import(`${dir}/cutest.js`)
  const module = await cutProto.import()
  const results = []
  for (const t of [...tests, ...testsProto]) {
    const name = t.name || t[0]
    const fn = module[name.split(" - ")[0]]
    if (!fn) continue // test.skip
    try {
      if (t.fn) expect(await t.fn(module)).toEqual(t.output)
      else expect(await fn(...t.slice(1, -1))).toEqual(t.at(-1))
      results.push({ name })
    } catch (error) {
      results.push({ name, error: error.message })
    }
  }
  postMessage(results)
}
const worker = new Worker(URL.createObjectURL(new Blob([`(${proto})(${JSON.stringify(import.meta.dir)})`])))
const results = await new Promise((resolve, reject) => {
  worker.onmessage = (event) => resolve(event.data)
  worker.onerror = reject
})
worker.terminate()
results.forEach(({ name, error }, i) => {
  test(`cut-proto ${name} #${i + 1}`, () => {
    if (error) throw new Error(error)
  })
})

// PROPERTY TESTS
// import { test, expect } from "bun:test"
import fc from "fast-check"
import cut from "./cut.js"
import lodash from "lodash-es"

fc.configureGlobal({ numRuns: process.env.RUNS })

const anyOpts = {
  withBigInt: true,
  withBoxedValues: true,
  withDate: true,
  withMap: true,
  withNullPrototype: true,
  withObjectString: true,
  withSet: true,
  withTypedArray: true,
  withSparseArray: true,
  withUnicodeString: true,
}
const any = fc.anything(anyOpts)

// Throw only if the property fails
function assert(...args) {
  const fn = args.at(-1)
  const property = fc.property(...args.slice(0, -1), (...inner) => (fn(...inner), true))
  fc.assert(property)
}
// Throw if the property fails or returns falsy
function assertTrue(...args) {
  fc.assert(fc.property(...args))
}
function assertAsync(...args) {
  fc.assert(fc.asyncProperty(...args))
}
function assertThrows(...args) {
  const fn = args.at(-1)
  const property = fc.property(...args.slice(0, -1), (...inner) => {
    let threw = false
    try {
      fn(...inner)
    } catch (e) {
      threw = true
    }
    if (!threw) throw new Error("Did not throw")
  })
  fc.assert(property)
}

// --- access ---

test("access do not throw", () => {
  cut.access({}, { toString: null })
  cut.access({}, [{ toString: null }])
  assert(any, any, (a, b) => cut.access(a, b))
})

test("access with null/undefined/[] is identity", () => {
  const obj = fc.oneof(fc.record({ a: fc.integer() }), fc.array(fc.integer()), fc.string())
  assert(obj, (a) => {
    if (!cut.equal(cut.access(a, null), a)) throw new Error("access(a, null) !== a")
    if (!cut.equal(cut.access(a, undefined), a)) throw new Error("access(a, undefined) !== a")
    if (!cut.equal(cut.access(a, []), a)) throw new Error("access(a, []) !== a")
  })
})

// --- equal ---

test("equal is always true for clones", () => {
  assertTrue(fc.clone(any, 2), ([a, b]) => cut.equal(a, b) && cut.equal(b, a))
})

test("equal compares dates to the millisecond", () => {
  expect(cut.equal(new Date(5), new Date(6))).toBe(false)
  expect(cut.equal(new Date(5), new Date(5))).toBe(true)
  expect(cut.equal(new Date(NaN), new Date(NaN))).toBe(true)
})

test("equal is similar to lodash.isEqual", () => {
  if (!cut.equal([{ __proto__: null }], [{ __proto__: null }])) throw "x"
  if (cut.equal({ __proto__: null }, {})) throw "x" // != lodash
  const any = fc.anything({ ...anyOpts, withNullPrototype: false })
  assert(any, any, (a, b) => {
    if (cut.equal(a, b) !== lodash.isEqual(a, b)) throw new Error("Not similar to lodash isEqual")
  })
})

test("equal is reflexive", () => {
  assertTrue(any, (a) => cut.equal(a, a))
})

test("equal is symmetric", () => {
  assert(any, any, (a, b) => {
    if (cut.equal(a, b) !== cut.equal(b, a)) throw new Error("equal(a, b) !== equal(b, a)")
  })
})

// --- is ---

test("is does not throw for any input", () => {
  cut.is(0n, null)
  cut.is({ __proto__: null }, null)
  cut.is(undefined, { __proto__: null })
  assert(any, any, (a, b) => {
    if ((cut.is(a) === cut.is(b)) !== cut.is(a, b)) throw new Error("(is(a) === is(b)) !== is(a, b)")
    if (cut.is(a, b) !== cut.is(b, a)) throw new Error("is(a, b) !== is(b, a)")
  })
})

test("is is always true for clones", () => {
  assertTrue(fc.clone(any, 2), ([a, b]) => cut.is(a) === cut.is(b))
})

test("is returns the correct type", () => {
  if (!cut.is(BigInt, 0n)) throw "x"
  assert(fc.bigInt(), (a) => cut.is(BigInt, a))
  assert(fc.boolean(), (a) => cut.is(Boolean, a))
  assert(fc.date(), (a) => cut.is(Date, a))
  assert(fc.float(), (a) => cut.is(Number, a))
  assert(fc.string(), (a) => cut.is(String, a))
  assert(fc.tuple(), (a) => cut.is(Array, a))
  assert(fc.func(fc.nat()), (a) => cut.is(Function, a)) // NOTE: does not work with fc.func()
  assert(fc.infiniteStream(), (a) => cut.is(Iterator, a))
  assertAsync(fc.infiniteStream(), async (a) => cut.is(Iterator, a))
  assert(fc.object(), (a) => cut.is(Object, a))
  assert(fc.int8Array(), (a) => cut.is(Int8Array, a))
})

// --- transform ---

const validDate = fc.date({ min: new Date("1970-01-02"), max: new Date("2100-01-01") }).filter((d) => !isNaN(d.getTime()))
const identity = (x) => x

test("transform with identity preserves structure", () => {
  const obj = fc.oneof(
    fc.integer(),
    fc.string(),
    fc.boolean(),
    fc.constant(null),
    fc.tuple(fc.integer(), fc.string()).map(([a, b]) => ({ a, b })),
    fc.array(fc.integer()),
    fc.tuple(fc.integer()).map(([b]) => ({ a: { b } })),
    fc.tuple(fc.array(fc.integer())).map(([a]) => ({ a })),
  )
  assertTrue(obj, (a) => cut.equal(cut.transform(a, identity), a))
})

test("transform does not throw for objects and arrays", () => {
  const obj = fc.oneof(
    fc.integer(),
    fc.string(),
    fc.boolean(),
    fc.constant(null),
    fc.tuple(fc.integer()).map(([a]) => ({ a })),
    fc.array(fc.integer()),
  )
  assert(obj, (a) => cut.transform(a, identity))
})

// --- sort ---

test("sort is idempotent", () => {
  assertTrue(fc.array(fc.integer()), (arr) => {
    const sorted1 = cut.sort(arr.slice())
    const sorted2 = cut.sort(sorted1.slice())
    return cut.equal(sorted1, sorted2)
  })
})

test("sort preserves length", () => {
  assertTrue(fc.array(fc.integer()), (arr) => cut.sort(arr.slice()).length === arr.length)
})

test("sort result is ordered", () => {
  assert(fc.array(fc.integer()), (arr) => {
    const sorted = cut.sort(arr.slice())
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i - 1] > sorted[i]) throw new Error(`Not sorted: ${sorted[i - 1]} > ${sorted[i]}`)
    }
  })
})

// --- unique ---

test("unique is idempotent", () => {
  assertTrue(fc.array(fc.integer()), (arr) => {
    const u1 = cut.unique(arr)
    const u2 = cut.unique(u1)
    return cut.equal(u1, u2)
  })
})

test("unique length <= original length", () => {
  assertTrue(fc.array(fc.integer()), (arr) => cut.unique(arr).length <= arr.length)
})

test("unique elements are subset of original", () => {
  assert(fc.array(fc.integer()), (arr) => {
    for (const v of cut.unique(arr)) {
      if (!arr.includes(v)) throw new Error(`unique element ${v} not in original`)
    }
  })
})

test("unique removes all duplicates", () => {
  assertTrue(fc.array(fc.integer()), (arr) => {
    const u = cut.unique(arr)
    return new Set(u).size === u.length
  })
})

// --- map ---

test("map with identity preserves array", () => {
  assertTrue(fc.array(fc.integer()), (arr) =>
    cut.equal(
      cut.map(arr, (x) => x),
      arr,
    ),
  )
})

test("map preserves length", () => {
  assertTrue(fc.array(fc.integer()), (arr) => cut.map(arr, (x) => x * 2).length === arr.length)
})

// --- filter ---

test("filter length <= original length", () => {
  assertTrue(fc.array(fc.integer()), (arr) => cut.filter(arr, () => true).length <= arr.length)
})

test("filter with true keeps all elements", () => {
  assertTrue(fc.array(fc.integer()), (arr) =>
    cut.equal(
      cut.filter(arr, () => true),
      arr,
    ),
  )
})

test("filter with false returns empty", () => {
  assertTrue(fc.array(fc.integer()), (arr) => cut.filter(arr, () => false).length === 0)
})

// --- min / max ---

test("min <= max for non-empty arrays", () => {
  assertTrue(fc.array(fc.integer(), { minLength: 1 }), (arr) => cut.min(arr) <= cut.max(arr))
})

test("min is in the array", () => {
  assertTrue(fc.array(fc.integer(), { minLength: 1 }), (arr) => arr.includes(cut.min(arr)))
})

test("max is in the array", () => {
  assertTrue(fc.array(fc.integer(), { minLength: 1 }), (arr) => arr.includes(cut.max(arr)))
})

// --- by key, against lodash ---

test("unique, sort, group, sum, min and max by key match lodash", () => {
  const rows = fc.array(fc.record({ a: fc.oneof(fc.integer({ min: 0, max: 5 }), fc.constant(NaN)), b: fc.integer({ min: -9, max: 9 }) }))
  assert(rows, (arr) => {
    expect(cut.unique(arr, "a")).toEqual(lodash.uniqBy(arr, "a"))
    expect(cut.sort(arr.slice(), "b")).toEqual(lodash.sortBy(arr, "b"))
    expect(cut.group(arr, "b")).toEqual(lodash.groupBy(arr, "b"))
    expect(cut.sum(arr, "b")).toBe(lodash.sumBy(arr, "b"))
    expect(cut.min(arr, "b")).toBe(lodash.minBy(arr, "b"))
    expect(cut.max(arr, "b")).toBe(lodash.maxBy(arr, "b"))
  })
})

// --- words ---

test("words always returns array of strings", () => {
  assertTrue(fc.string(), (str) => {
    const w = cut.words(str)
    return Array.isArray(w) && w.every((x) => typeof x === "string")
  })
})

test("words returns no empty strings", () => {
  assertTrue(fc.string(), (str) => cut.words(str).every((x) => x.length > 0))
})

// --- memoize ---

test("memoize returns same result as original", () => {
  assert(fc.integer(), (n) => {
    const fn = (x) => x * 2 + 1
    const memoized = cut.memoize(fn)
    if (memoized(n) !== fn(n)) throw new Error("memoized(n) !== fn(n)")
  })
})

test("memoize caches results", () => {
  assert(fc.integer(), (n) => {
    let calls = 0
    const fn = (x) => (calls++, x)
    const memoized = cut.memoize(fn)
    memoized(n)
    memoized(n)
    if (calls !== 1) throw new Error(`Expected 1 call, got ${calls}`)
  })
})

// --- timers and large arrays ---

test("debounce and throttle keep their own timer when wrapping the same function", async () => {
  const calls = []
  const f = (x) => calls.push(x)
  cut.debounce(f, 5)("a")
  cut.debounce(f, 5)("b")
  await Bun.sleep(20)
  cut.throttle(f, 5)("c")
  expect(calls).toEqual(["a", "b", "c"])
})

test("every and wait stop each loop they start, even on the same function", async () => {
  let n = 0
  const f = () => n++
  await Promise.all([cut.every(f, 5, 3), cut.every(f, 5, 3), cut.wait(f, 5), cut.wait(f, 5)])
  await Bun.sleep(20)
  expect(n).toBe(8)
})

test("min and max handle a million items", () => {
  const arr = Array.from({ length: 1e6 }, (_, i) => i)
  expect([cut.min(arr), cut.max(arr)]).toEqual([0, 999999])
})

// --- Date_start / Date_end ---

test("Date_start <= original date", () => {
  const unit = fc.constantFrom("year", "month", "day", "hour", "minute", "second")
  assertTrue(validDate, unit, (d, u) => {
    return +cut.start(d, u) <= +d
  })
})

test("Date_end >= original date", () => {
  const unit = fc.constantFrom("year", "month", "day", "hour", "minute", "second")
  assertTrue(validDate, unit, (d, u) => {
    return +cut.end(d, u) >= +d
  })
})

test("Date_start <= Date_end for same date and unit", () => {
  const unit = fc.constantFrom("year", "month", "day", "hour", "minute", "second")
  assertTrue(validDate, unit, (d, u) => {
    return +cut.start(d, u) <= +cut.end(d, u)
  })
})

// --- Date_plus / Date_minus ---

test("Date_minus and Date_plus shift local calendar days", () => {
  const days = fc.integer({ min: 0, max: 1000 })
  fc.assert(
    fc.property(validDate, days, (date, n) => {
      const expected = new Date(date)
      if (n) expected.setDate(expected.getDate() - n)
      const back = cut.minus(date, { days: n })
      expect(+back).toBe(+expected)
      if (n) expected.setDate(expected.getDate() + n)
      expect(+cut.plus(back, { days: n })).toBe(+expected)
    }),
    { examples: [[new Date("2059-10-26T00:00:00Z"), 945]] },
  )
})

test("Date_plus with 0 is identity", () => {
  assertTrue(validDate, (d) => {
    return +cut.plus(d, { days: 0 }) === +d
  })
})

// --- RegExp_plus / RegExp_minus ---

test("RegExp_plus then RegExp_minus roundtrips", () => {
  const flag = fc.constantFrom("g", "i", "m", "s")
  assert(flag, (f) => {
    const re = /abc/
    const added = cut.replace.plus ? cut.by.name.RegExp_plus(re, f) : cut.by.name.RegExp_plus(re, f)
    const removed = cut.by.name.RegExp_minus(added, f)
    if (removed.source !== re.source) throw new Error("source changed")
    if (removed.flags !== re.flags) throw new Error(`flags not restored: ${removed.flags} !== ${re.flags}`)
  })
})

test("RegExp_plus is idempotent", () => {
  const flag = fc.constantFrom("g", "i", "m", "s")
  assert(flag, (f) => {
    const re = /abc/
    const once = cut.by.name.RegExp_plus(re, f)
    const twice = cut.by.name.RegExp_plus(once, f)
    if (once.flags !== twice.flags) throw new Error(`Not idempotent: ${once.flags} !== ${twice.flags}`)
  })
})

// --- compare ---

test("compare is antisymmetric", () => {
  const { compare: cmp } = cut.by.name
  assert(fc.oneof(fc.integer(), fc.string()), fc.oneof(fc.integer(), fc.string()), (a, b) => {
    const ab = cmp(a, b)
    const ba = cmp(b, a)
    if (ab === 0 && ba !== 0) throw new Error(`compare(${a},${b})=0 but compare(${b},${a})=${ba}`)
    if (ab > 0 && ba >= 0) throw new Error(`compare(${a},${b})=${ab} but compare(${b},${a})=${ba}`)
    if (ab < 0 && ba <= 0) throw new Error(`compare(${a},${b})=${ab} but compare(${b},${a})=${ba}`)
  })
})

test("compare is reflexive", () => {
  const { compare: cmp } = cut.by.name
  assert(fc.oneof(fc.integer(), fc.string()), (a) => {
    if (cmp(a, a) !== 0) throw new Error(`compare(${a},${a}) !== 0`)
  })
})

// --- format ---

test("format does not throw for any String, Number or Date", () => {
  const strnumdate = fc.oneof(fc.string(), fc.float(), fc.date(), fc.bigInt())
  assert(strnumdate, (a) => cut.format(a))
})

test("format throws for anything else than String, Number or Date", () => {
  const notstrnumdate = any.filter((a) => ![String, Number, BigInt, Date].includes(a?.constructor))
  assertThrows(notstrnumdate, (a) => cut.format(a))
})

test("format always returns a string", () => {
  const strnumdate = fc.oneof(fc.string(), fc.float(), fc.date(), fc.bigInt())
  assertTrue(strnumdate, (a) => typeof cut.format(a) === "string")
})

test("format of NaN is always '-'", () => {
  assertTrue(fc.constantFrom("", "0.00", "$", "%", "E"), (fmt) => cut.format(NaN, fmt) === "-")
})

const locale = fc.constantFrom("en", "fr", "de", "es", "it", "ja", "ne", "pt-BR", "de-BE", "fr-BE", "sv-SE")

test("format of a Number with a locale or a currency code matches toLocaleString", () => {
  assert(fc.float({ noNaN: true }), locale, (n, l) => expect(cut.format(n, l)).toBe(n.toLocaleString(l)))
  for (const currency of Intl.supportedValuesOf("currency")) expect(cut.format(1234.5, currency)).toBe((1234.5).toLocaleString("en", { style: "currency", currency }))
})

test("format of a Number keeps options apart and untouched", () => {
  const options = { style: "currency", currency: "EUR" }
  expect(cut.format(1010, "fr", options)).toBe((1010).toLocaleString("fr", options))
  expect(cut.format(1010, "fr")).toBe((1010).toLocaleString("fr"))
  expect(options).toEqual({ style: "currency", currency: "EUR" })
})

test("format of a Date with a style and a locale matches toLocaleDateString", () => {
  const style = fc.constantFrom("full", "long", "medium", "short")
  assert(validDate, style, locale, (d, s, l) => expect(cut.format(d, s, l)).toBe(d.toLocaleDateString(l, { dateStyle: s })))
})

// --- parse ---

test("parse does not throw for any String", () => {
  const d = new Date()
  assert(fc.string(), (a) => cut.parse(d, a))
})

// --- duration ---

test("String_duration parses Number_duration output", () => {
  const ms = fc.constantFrom(500, 1000, 60000, 3600000, 86400000)
  assert(ms, (n) => {
    const formatted = cut.duration(n)
    const parsed = cut.duration(formatted)
    if (typeof parsed !== "number" || isNaN(parsed)) throw new Error(`Could not parse "${formatted}" back`)
  })
})

// --- proto ---

test("import without ?proto leaves prototypes untouched, even from a folder named proto", async () => {
  const dir = mkdtempSync(join(tmpdir(), "proto-"))
  copyFileSync("cut.js", join(dir, "cut.js"))
  await import(join(dir, "cut.js"))
  rmSync(dir, { recursive: true })
  expect({}.map).toBeUndefined()
})

test("every exported function is reachable from the cut object", async () => {
  const exported = Object.entries(await import("./cut.js")).filter(([k, v]) => k !== "default" && v instanceof Function)
  expect(exported.filter(([k]) => !cut[k] && !cut.by.name[k]).map(([k]) => k)).toEqual([])
  expect(
    Object.values(cut.by.constructor)
      .flatMap(Object.keys)
      .filter((k) => !cut[k]),
  ).toEqual([])
})
