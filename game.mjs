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

  #memory
  constructor(cards, pick, memory) {
    if (!cards.length) throw new Error('Нужна хотя бы одна карточка')
    this.#cards = [...cards]
    this.#pick = pick
    this.#memory = memory
    if (memory) {
      // Restore image IDs, never a caption from a different exercise.
      const saved = memory.read()
      const images = new Map(cards.map(c => [c.image, c]))
      if (saved && saved.set === JSON.stringify([...images.keys()]) &&
          Array.isArray(saved.remaining) && images.has(saved.last) &&
          new Set(saved.remaining).size === saved.remaining.length &&
          saved.remaining.every(id => images.has(id) && id !== saved.last)) {
        this.#last = images.get(saved.last)
        this.#order = saved.remaining.map(id => images.get(id))
      }
    }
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
    this.#last = this.#order.pop()
    this.#memory?.write({
      set: JSON.stringify(this.#cards.map(c => c.image)),
      remaining: this.#order.map(c => c.image),
      last: this.#last.image
    })
    return this.#last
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
  #best = 0

  constructor(names, cards, pick = randomIndex, memory) {
    if (![1, 2].includes(names.length)) throw new Error('Нужен один или два игрока')
    this.#players = names.map((name, i) => name.trim() || `Игрок ${i + 1}`)
    this.#scores = names.map(() => 0)
    this.#pick = pick
    this.#deck = new Deck(cards, pick, memory)
    this.nextRound()
  }

  get state() {
    const solo = this.#players.length === 1
    return {
      players: [...this.#players], scores: [...this.#scores],
      turn: this.#turn, round: this.#round, card: this.#card,
      pressed: [...this.#pressed], ended: this.#ended,
      completed: this.#round - Number(!this.#ended), best: this.#best,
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
      this.#best = Math.max(this.#best, this.#pressed.size)
      this.#turn = (this.#turn + 1) % this.#players.length
      this.#card = this.#deck.draw()
    }
    return true
  }
}
