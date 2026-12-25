import test from 'node:test'
import assert from 'node:assert/strict'
import { draw, validQuiz, photos } from '../lib/quiz.ts'

const bank = {
  salt: 'test only',
  texts: Array.from({ length: 15 }, (_, i) => 'Example ' + i),
  key: 'AH'.repeat(13),
}

test('reject incomplete, duplicate and single-origin banks', () => {
  assert(validQuiz(bank))
  assert(!validQuiz({ ...bank, key: bank.key.slice(1) }))
  assert(!validQuiz({ ...bank, texts: Array(15).fill('Repeated') }))
  assert(!validQuiz({ ...bank, key: 'H'.repeat(bank.key.length) }))
})

test('stable, mixed and correctly keyed draws across 100 participants', () => {
  const variants = new Set()
  for (let owner = 1; owner <= 100; owner++) {
    const attempt = draw(bank, owner, 1, 1000)
    assert.deepEqual(draw(bank, owner, 1, 1000), attempt)
    assert.equal(new Set(attempt.images).size, 5)
    assert.equal(new Set(attempt.texts).size, 5)
    const indices = [
      ...attempt.texts.map(t => bank.texts.indexOf(t)),
      ...attempt.images.map(i => bank.texts.length + i - 1),
    ]
    assert(attempt.images.every(i => i >= 1 && i <= photos))
    assert.equal(indices.map(i => bank.key[i]).join(''), attempt.key)
    for (const half of [attempt.key.slice(0,5), attempt.key.slice(5)]) {
      assert([2,3].includes([...half].filter(c => c === 'A').length))
    }
    variants.add(indices.join(','))
  }
  assert(variants.size > 95)
})
