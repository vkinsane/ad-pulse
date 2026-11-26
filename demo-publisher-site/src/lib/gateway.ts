/**
 * Dummy payment gateway -- nothing here talks to a network or stores card
 * data. It validates the shape of what was entered and "authorises" after a
 * short delay, with magic test values to exercise the failure path.
 */

export const TEST_CARD_SUCCESS = '4242 4242 4242 4242'
export const TEST_CARD_DECLINED = '4000 0000 0000 0002'
export const TEST_UPI_DECLINED = 'fail@upi'

export type PaymentMethod = 'card' | 'upi'

export type PaymentDetails =
  | { method: 'card'; number: string; name: string; expiry: string; cvv: string }
  | { method: 'upi'; upiId: string }

export type ChargeResult = { ok: true; transactionId: string } | { ok: false; reason: string }

export const digitsOnly = (v: string): string => v.replace(/\D/g, '')

export function formatCardNumber(v: string): string {
  return digitsOnly(v).slice(0, 16).replace(/(.{4})/g, '$1 ').trim()
}

export function formatExpiry(v: string): string {
  const d = digitsOnly(v).slice(0, 4)
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d
}

export function luhnValid(number: string): boolean {
  const digits = digitsOnly(number)
  if (digits.length < 13) return false
  let sum = 0
  digits
    .split('')
    .reverse()
    .forEach((ch, i) => {
      let n = Number(ch)
      if (i % 2 === 1) {
        n *= 2
        if (n > 9) n -= 9
      }
      sum += n
    })
  return sum % 10 === 0
}

export function expiryValid(expiry: string, now = new Date()): boolean {
  const m = /^(\d{2})\/(\d{2})$/.exec(expiry)
  if (!m) return false
  const month = Number(m[1])
  const year = 2000 + Number(m[2])
  if (month < 1 || month > 12) return false
  // valid through the last day of the expiry month
  return new Date(year, month, 0, 23, 59, 59) >= now
}

export function cardBrand(number: string): string {
  const d = digitsOnly(number)
  if (d.startsWith('4')) return 'Visa'
  if (/^5[1-5]/.test(d)) return 'Mastercard'
  if (/^3[47]/.test(d)) return 'Amex'
  if (/^6/.test(d)) return 'RuPay'
  return 'Card'
}

export function charge(details: PaymentDetails, _amountRupees: number): Promise<ChargeResult> {
  return new Promise((resolve) => {
    setTimeout(() => {
      const declined =
        details.method === 'card' ? digitsOnly(details.number) === digitsOnly(TEST_CARD_DECLINED) : details.upiId.toLowerCase() === TEST_UPI_DECLINED
      resolve(
        declined
          ? { ok: false, reason: 'Your bank declined this payment. Try a different payment method.' }
          : { ok: true, transactionId: `txn_${Math.random().toString(36).slice(2, 12)}` },
      )
    }, 1800)
  })
}
