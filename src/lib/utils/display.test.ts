import { strict as assert } from "node:assert"
import { test } from "node:test"
import {
  cleanPlainText,
  formatAnimeCardMeta,
  formatJoinDate,
  getAvatarInitials,
} from "./display"

test("formatAnimeCardMeta drops sentinel <= 0 years, singularizes 1 ep, and formats large counts", () => {
  assert.equal(formatAnimeCardMeta(0, 1), "1 ep")
  assert.equal(formatAnimeCardMeta(2025, 1_000_000), "2025 · 1,000,000 eps")
  assert.equal(formatAnimeCardMeta(1970, 0), "1970")
  assert.equal(formatAnimeCardMeta(null, null), "")
})

test("formatJoinDate hides invalid and epoch-0 sentinel dates", () => {
  assert.equal(formatJoinDate("1970-01-01T00:00:00.000Z"), null)
  assert.equal(formatJoinDate(new Date(0)), null)
  assert.equal(formatJoinDate("not-a-date"), null)
  assert.equal(formatJoinDate("2026-12-08T00:00:00.000Z"), "Dec 8, 2026")
})

test("getAvatarInitials keeps multi-codepoint ZWJ emoji clusters intact", () => {
  assert.equal(getAvatarInitials("👩🏽‍💻 Đặng Thị"), "👩🏽‍💻Đ")
  assert.equal(getAvatarInitials("  Saku Shiina"), "SA")
  assert.equal(getAvatarInitials("J"), "J")
  assert.equal(getAvatarInitials("   "), "U")
})

test("cleanPlainText strips HTML tags, entities, and inline markdown wrappers", () => {
  assert.equal(
    cleanPlainText(
      "<script>alert(1)</script> &amp; **bold** __italic__ `code`<br/>line"
    ),
    "alert(1) & bold italic code line"
  )
})
