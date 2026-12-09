import { test } from "node:test"
import { strict as assert } from "node:assert"
import {
  CREATOR_PROFILE_PATH,
  isVerifiedCreatorHandle,
} from "./verified-creators"

test("only desu is attributed as the verified creator", () => {
  assert.equal(CREATOR_PROFILE_PATH, "/u/desu")
  assert.equal(isVerifiedCreatorHandle(" @DESU "), true)
  for (const alias of ["shiina", "saku", "shiinasaku", "desu2", null]) {
    assert.equal(isVerifiedCreatorHandle(alias), false)
  }
})
