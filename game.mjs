export const TEETH = 12

// Discard the incomplete last interval so all choices have equal probability.
function randomIndex(count) {
  const sample = new Uint32Array(1)
  const limit = 2 ** 32 - (2 ** 32 % count)
  do {
    crypto.getRandomValues(sample)
  } while (sample[0] >= limit)
  return sample[0] % count
}

class Deck {
  #cards
  #order = []
  #last
  #pick

  constructor(cards, pick) {
    if (!cards.length) throw new Error('Нужна хотя бы одна карточка')
    this.#cards = [...cards]
    this.#pick = pick
  }

  draw() {
    if (!this.#order.length) {
      const pack = this.#order = [...this.#cards]
      for (let i = pack.length - 1; i > 0; i--) {
        const j = this.#pick(i + 1)
        ;[pack[i], pack[j]] = [pack[j], pack[i]]
      }
      // Even at the join between two packs, a replacement must look new.
      const end = pack.length - 1
      if (end > 0 && pack[end] === this.#last) {
        const j = this.#pick(end)
        ;[pack[end], pack[j]] = [pack[j], pack[end]]
      }
    }
    return this.#last = this.#order.pop()
  }
}

export class Game {
  #deck
  #pick
  #bad
  #pressed = new Set()
  #turn
  #round = 0
  #scores
  #players
  #card
  #ended = false

  constructor(names, cards, pick = randomIndex) {
    if (![1, 2].includes(names.length)) throw new Error('Нужен один или два игрока')
    this.#players = names.map((name, i) => name.trim() || `Игрок ${i + 1}`)
    this.#scores = names.map(() => 0)
    this.#pick = pick
    this.#deck = new Deck(cards, pick)
    this.nextRound()
  }

  get state() {
    const solo = this.#players.length === 1
    return {
      players: [...this.#players], scores: [...this.#scores],
      turn: this.#turn, round: this.#round, card: this.#card,
      pressed: [...this.#pressed], ended: this.#ended,
      winner: this.#ended && !solo ? 1 - this.#turn : null,
    }
  }

  nextRound() {
    if (this.#round && !this.#ended) return false
    this.#bad = this.#pick(TEETH)
    this.#pressed.clear()
    this.#turn = this.#round % this.#players.length
    this.#round++
    this.#ended = false
    this.#card = this.#deck.draw()
    return true
  }

  skip() {
    if (this.#ended) return false
    this.#card = this.#deck.draw()
    return true
  }

  press(index) {
    if (this.#ended || !Number.isInteger(index) || index < 0 ||
        index >= TEETH || this.#pressed.has(index)) return false
    if (index === this.#bad) {
      this.#ended = true
      if (this.#players.length === 2) this.#scores[1 - this.#turn]++
    } else {
      this.#pressed.add(index)
      this.#turn = (this.#turn + 1) % this.#players.length
      this.#card = this.#deck.draw()
    }
    return true
  }
}
