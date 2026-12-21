import { describe, expect, it } from 'vitest'
import { onboardSchema } from './onboardForm'

const errorsFor = (values: object) => {
  const result = onboardSchema.safeParse(values)
  return result.success ? {} : Object.fromEntries(result.error.issues.map((i) => [i.path.join('.'), i.message]))
}

describe('onboardSchema', () => {
  it('needs only a name when the admin runs the account', () => {
    expect(errorsFor({ name: 'Bloom Bakery', login: 'You run it' })).toEqual({})
    // Leftover login fields from toggling back are ignored, not validated.
    expect(errorsFor({ name: 'Bloom Bakery', login: 'You run it', loginEmail: 'nope', loginPassword: 'x' })).toEqual({})
  })

  it('rejects a blank name', () => {
    expect(errorsFor({ name: '   ', login: 'You run it' })).toHaveProperty('name')
  })

  it('needs a valid email and an 8-72 character password for a login', () => {
    expect(errorsFor({ name: 'B', login: 'Give them a login', loginEmail: 'bad', loginPassword: 'short' })).toEqual({
      loginEmail: 'Enter a valid email',
      loginPassword: '8 to 72 characters',
    })
    expect(errorsFor({ name: 'B', login: 'Give them a login', loginEmail: 'ops@bloom.test', loginPassword: 'long-enough' })).toEqual({})
  })
})
