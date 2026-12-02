import { strict as assert } from "node:assert"
import { beforeEach, describe, test } from "node:test"
import {
  cacheMetric,
  operationName,
  resetMetrics,
  snapshotMetrics,
  upstreamError,
  upstreamOk,
  upstreamRequest,
  upstreamRetry,
} from "./metrics"

beforeEach(() => {
  resetMetrics()
})

describe("operationName", () => {
  test("reads the name from a printed document", () => {
    assert.equal(
      operationName("query AnimeDetail($id: Int!) { Media(id: $id) { id } }"),
      "AnimeDetail"
    )
  })

  test("handles mutation documents", () => {
    assert.equal(
      operationName("mutation UpdateEntry { save { id } }"),
      "UpdateEntry"
    )
  })

  test("falls back for anonymous selections", () => {
    assert.equal(operationName("{ Media { id } }"), "anonymous")
  })
})

describe("snapshotMetrics", () => {
  test("upstream total equals the sum of per-operation counts", () => {
    // Regression: counting the parent key and the per-operation key made the
    // total double-count every call once the keys shared a prefix.
    upstreamRequest("AnimeDetail")
    upstreamOk("AnimeDetail", 100)
    upstreamRequest("AnimeSearch")
    upstreamOk("AnimeSearch", 200)

    const snapshot = snapshotMetrics()
    const perOperation = Object.values(snapshot.upstream.byOperation).reduce(
      (sum, value) => sum + value,
      0
    )

    assert.equal(snapshot.upstream.total, 2)
    assert.equal(perOperation, 2)
    assert.deepEqual(snapshot.upstream.byOperation, {
      AnimeDetail: 1,
      AnimeSearch: 1,
    })
  })

  test("records errors, rate limits and retries separately", () => {
    upstreamRequest("AnimeDetail")
    upstreamError("AnimeDetail", 429, 50)
    upstreamRetry("AnimeDetail", 429)

    const snapshot = snapshotMetrics()
    assert.equal(snapshot.upstream.errors, 1)
    assert.equal(snapshot.upstream.rateLimited, 1)
    assert.equal(snapshot.upstream.retries, 1)
    // Errors still contribute a latency sample.
    assert.equal(snapshot.upstream.latency.count, 1)
  })

  test("averages latency over successes and failures", () => {
    upstreamRequest("A")
    upstreamOk("A", 100)
    upstreamRequest("B")
    upstreamError("B", 500, 300)

    const snapshot = snapshotMetrics()
    assert.equal(snapshot.upstream.latency.count, 2)
    assert.equal(snapshot.upstream.latency.avgMs, 200)
    assert.equal(snapshot.upstream.latency.maxMs, 300)
  })

  test("cache hit rate counts every cache layer", () => {
    cacheMetric.memoryHit()
    cacheMetric.entityMemoryHit()
    cacheMetric.inflightHit()
    cacheMetric.edgeHit()
    cacheMetric.edgeMiss() // the only request that reached the network

    const snapshot = snapshotMetrics()
    assert.equal(snapshot.derived.requestsServed, 5)
    assert.equal(snapshot.derived.cacheHitRate, 80)
  })

  test("reports a null hit rate when nothing has been served", () => {
    const snapshot = snapshotMetrics()
    assert.equal(snapshot.derived.cacheHitRate, null)
    assert.equal(snapshot.derived.requestsServed, 0)
    assert.equal(snapshot.upstream.total, 0)
  })

  test("resetMetrics clears every counter", () => {
    cacheMetric.edgeHit()
    upstreamRequest("AnimeDetail")

    resetMetrics()

    const snapshot = snapshotMetrics()
    assert.equal(snapshot.cache.edgeHits, 0)
    assert.equal(snapshot.upstream.total, 0)
  })
})
