import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, TEETH } from '../game.mjs'
import { groups, modes } from '../sound-s.mjs'

const names = ['  Соня ', 'Миша']
const cards = groups[0].cards

test('Каждый зуб может закрыть пасть на первом и последнем ходе', () => {
  assert.equal(TEETH, 12)
  for (let bad = 0; bad < TEETH; bad++) {
    for (const first of [true, false]) {
      let choices = 0
      const game = new Game(names, cards.slice(0, 10), n => {
        if (n !== 12) return 0
        choices++
        return bad
      })
      assert.equal(game.state.players[0], 'Соня')
      for (let i = 0; i < 25; i++) game.skip()
      assert.equal(game.state.turn, 0)
      assert.deepEqual(game.state.scores, [0, 0])
      assert.equal(game.nextRound(), false)
      if (!first) {
        for (let i = 0; i < TEETH; i++) {
          if (i === bad) continue
          const before = game.state
          assert.ok(game.press(i))
          assert.equal(game.press(i), false)
          assert.equal(game.state.ended, false)
          assert.equal(game.state.turn, 1 - before.turn)
          assert.notEqual(game.state.card, before.card)
        }
      }
      assert.ok(game.press(bad))
      assert.equal(choices, 1)
      const end = game.state
      assert.equal(end.ended, true)
      assert.equal(end.pressed.length, first ? 0 : 11)
      assert.equal(end.winner, first ? 1 : 0)
      assert.deepEqual(end.scores, first ? [0, 1] : [1, 0])
      assert.equal(game.skip(), false)
      for (let i = 0; i < TEETH; i++) assert.equal(game.press(i), false)
      assert.deepEqual(game.state, end)
      assert.ok(game.nextRound())
      assert.equal(choices, 2)
      assert.equal(game.state.turn, 1)
      assert.equal(game.state.pressed.length, 0)
      assert.deepEqual(game.state.scores, end.scores)
      game.press(bad)
      assert.equal(game.state.ended, true)
    }
  }
})

test('Один игрок, пустое имя и число здоровых зубов', () => {
  const game = new Game([' '], cards, () => 0)
  assert.deepEqual(game.state.players, ['Игрок 1'])
  for (const index of [-1, 12, 0.5, null]) assert.equal(game.press(index), false)
  game.press(2)
  game.press(10)
  game.press(0)
  assert.equal(game.state.turn, 0)
  assert.equal(game.state.winner, null)
  assert.deepEqual(game.state.scores, [0])
  assert.deepEqual(game.state.pressed, [2, 10])
})

test('Состав всех восьми колод', () => {
  assert.deepEqual(groups.map(g => g.cards.length), [20, 20, 20, 20, 80])
  assert.deepEqual(modes.map(g => g.cards.length), [20, 20, 20])
  assert.equal(new Set(groups.at(-1).cards.map(c => c.caption)).size, 80)
  assert.equal(new Set([...groups, ...modes].flatMap(g => g.cards.map(c => c.image))).size, 100)
  assert.ok(modes[0].cards.every(c => c.caption.endsWith('.')))
  assert.ok(modes[1].cards.every(c => !c.caption))
  assert.ok(modes[2].cards.every(c => c.caption.endsWith('…')))
})

for (const deck of [...groups, ...modes]) {
  test(deck.label + ' — без повторов при замене и переходах между раундами', () => {
    const game = new Game(names, deck.cards)
    let previous
    for (let cycle = 0; cycle < 10; cycle++) {
      const seen = new Set()
      for (let i = 0; i < deck.cards.length; i++) {
        const {card, turn} = game.state
        assert.notEqual(card.image, previous)
        previous = card.image
        seen.add(previous)
        if (i % 3 === 0) {
          game.press(game.state.pressed.length)
          if (game.state.ended) game.nextRound()
        } else {
          game.skip()
          assert.equal(game.state.turn, turn)
        }
      }
      assert.equal(seen.size, deck.cards.length)
    }
  })
}

test('1000 раундов подряд, чередование первого игрока, сохранение счёта', () => {
  const game = new Game(['', '  '], cards)
  assert.deepEqual(game.state.players, ['Игрок 1', 'Игрок 2'])
  const reachable = new Set()
  for (let r = 0; r < 1000; r++) {
    assert.equal(game.state.turn, r % 2)
    for (let tooth = 0; tooth < 12; tooth++) {
      game.press(tooth)
      if (game.state.ended) {
        reachable.add(tooth)
        break
      }
    }
    assert.equal(game.state.scores.reduce((a, b) => a + b), r + 1)
    game.nextRound()
  }
  assert.equal(reachable.size, 12)
})

test('Каждый из 100 рисунков доступен как WebP', async () => {
  const {readFile} = await import('node:fs/promises')
  for (const {image} of [...groups.at(-1).cards, ...modes[0].cards]) {
    const bytes = await readFile(new URL('../' + image, import.meta.url))
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', image)
  }
})

test('Даже до пропуска в каждом задании есть два твёрдых [С]', () => {
  // Only count the hard contexts present in this particular set of phrases.
  const hard = /с(?=[аоуы]|л[ао]|п[ао]|т[аоуывр]|н[аоы])/giu
  const [repeat, compose, finish] = modes.map(m => m.cards)
  for (const [i, card] of repeat.entries()) {
    const prompt = finish[i].caption
    assert.equal(compose[i].image, card.image)
    assert.equal(finish[i].image, card.image)
    assert.equal(prompt, card.caption.replace(/[^ ]+$/, '…'))
    assert.ok((prompt.match(hard) || []).length >= 2, prompt)
    assert.doesNotMatch(card.caption, /с[еёиюяь]/iu)
  }
})

test('Общая очередь сюжетов сохраняется после смены задания и партии', () => {
 let saved
 const memory={read:()=>saved,write:value=>{saved=JSON.parse(JSON.stringify(value))}}
 const seen=new Set()
 for(let i=0;i<20;i++){
   const mode=modes[i%3]
   const game=new Game(names,mode.cards,undefined,memory)
   const {card}=game.state
   assert.equal(card.caption,mode.cards.find(c=>c.image===card.image).caption)
   assert.ok(!seen.has(card.image))
   seen.add(card.image)
 }
 const previous=saved.last
 const game=new Game(names,modes[0].cards,undefined,memory)
 assert.notEqual(game.state.card.image,previous)
})

test('В итогах учитываются завершённые раунды и лучшая одиночная попытка', () => {
 const solo=new Game(['Лиза'],cards,()=>0)
 solo.press(1);solo.press(2)
 assert.equal(solo.state.completed,0)
 assert.equal(solo.state.best,2)
 solo.press(0);solo.nextRound();solo.press(1)
 assert.equal(solo.state.completed,1)
 assert.equal(solo.state.best,2)
 const pair=new Game(names,cards,()=>0)
 pair.press(0)
 assert.deepEqual(pair.state.scores,[0,1])
 pair.nextRound();pair.press(0)
 assert.equal(pair.state.completed,2)
 assert.deepEqual(pair.state.scores,[1,1])
})
