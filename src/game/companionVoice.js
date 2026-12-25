// Fictional dialogue only. Preferences are stable across devices and releases,
// separate from sealed collectible traits and the player's private notes.
const menu = {
  Dog: [
    ['sweet potato bites', 'The middle goes all soft and fluffy.', 'I like to squash one flat with my nose. Sometimes it sticks.'],
    ['crunchy carrot sticks', 'I love that first loud snap.', 'I like to take one enormous crunch, then listen for the echo.'],
    ['little pumpkin biscuits', 'They’re crisp around the edges and soft in the middle.', 'I nibble all the way around the edge first. It’s my way of making one last longer.'],
    ['apple slices', 'That little spray of juice when I bite down gets me every time.', 'I pick the thinnest slice first. It makes the sharpest crack.'],
    ['warm chicken', 'I can smell it before the lid even comes off.', 'I try to sit very still. The rest of me cooperates. My tail doesn’t.'],
    ['green beans', 'I like the squeak they make against my teeth.', 'The long ones stick out on both sides of my mouth. I look like I have a mustache.'],
    ['little beef strips', 'They’re chewy enough to keep me busy.', 'I take mine to a quiet corner and settle in for a good long chew.'],
    ['blueberries', 'A whole mouthful of summer in one tiny bite.', 'Sometimes I nudge one across the ground just to see which way it rolls.'],
  ],
  Cat: [
    ['flaky salmon', 'I like how it falls apart with barely a touch.', 'I separate one tiny flake and save it for the very end.'],
    ['shredded chicken', 'I love pulling apart those little ribbons.', 'I pretend I’m just passing through the kitchen. Then I pass through again.'],
    ['warm turkey', 'The smell makes the whole room feel cozy.', 'I always tell myself I’ll wait for it to cool. I’m getting better at waiting.'],
    ['little pieces of cod', 'I barely have to touch one and it falls into petals.', 'I like to pick up a single piece without moving any of the others. It takes practice.'],
    ['a spoonful of pumpkin', 'It’s so smooth I barely have to chew.', 'I always end up with one tiny spot on my nose that I just can’t reach.'],
    ['little bits of egg', 'I go straight for the crumbly yellow part.', 'I can pick it out of a whole bowl without disturbing a thing.'],
    ['warm chicken broth', 'The steam tickles my nose.', 'I like to watch the surface go still between sips. There’s another cat in there.'],
    ['flaked trout', 'I like the soft layers and the smell of the river.', 'I can be fast asleep and still hear the first little flake hit the dish.'],
  ],
  Rabbit: [
    ['fresh basil leaves', 'The smell stays with me long after the last bite.', 'I start at the tip and stop just before the stem. Then I eat the stem too.'],
    ['dandelion greens', 'I like the tiny bitter bite at the end.', 'I can find the tender ones even in a whole field of lookalikes.'],
    ['crisp romaine', 'The middle makes a wonderful little crackle.', 'I eat the soft parts first and save that crunchy rib for last.'],
  ],
  Fox: [
    ['blackberries', 'One tastes sweet, the next makes me squint.', 'I keep trying to guess which one will be tart. I’m almost always wrong.'],
    ['ripe blueberries', 'I like the pop when the skin breaks.', 'I roll one away and pounce before it gets far. Dinner and a game.'],
    ['little bites of egg', 'The soft middle is the best bit.', 'I can be very patient when I know there’s a golden center waiting.'],
  ],
  Capybara: [
    ['tender grass shoots', 'They taste like the first warm day after rain.', 'I could spend a whole afternoon finding the sweetest patch.'],
    ['water grass', 'I love that cool, clean crunch.', 'I like it best when it’s still dripping. Half the fun is the little splashes.'],
    ['fresh hay', 'It smells like sunshine even on a wet day.', 'I go for the soft leafy bits before the stems.'],
  ],
  Raccoon: [
    ['sweet peas', 'Opening the pod feels like unwrapping a present.', 'I line them up by size. The little ones always roll away.'],
    ['ripe pears', 'They’re so juicy I have to be quick.', 'I turn each one around to find the softest spot first.'],
    ['blackberries', 'They burst like tiny water balloons.', 'I always think I’ve got away with sneaking one until I leave a purple print.'],
  ],
  Axolotl: [
    ['tiny water bugs', 'I love the little zigzag they make in the water.', 'I hold still until the ripples fade. Then, one quick gulp!'],
    ['earthworms', 'I like the wiggle just before I take a bite.', 'I wait for one end to drift close. The other end usually has different plans.'],
    ['little freshwater shrimp', 'I like that tiny bit of crunch.', 'I watch them scoot backward and try to work out where they’ll stop.'],
  ],
  Parrot: [
    ['sweet peppers', 'I love the hollow crunch.', 'I can copy that sound so well I make myself hungry.'],
    ['mango', 'The juice is like a drop of sunshine.', 'I always think I can eat it neatly. I have never once been right.'],
    ['pomegranate seeds', 'Each one gives a tiny pop.', 'I pick them out one by one, like notes in a song.'],
  ],
  Otter: [
    ['fresh mussels', 'The best bite is tucked inside a little puzzle.', 'I like the tap, tap, crack almost as much as the taste.'],
    ['silver minnows', 'I love the chase as much as the meal.', 'I follow the flash of silver until the whole school turns at once.'],
    ['crayfish', 'There’s a sweet little bite inside that shell.', 'I turn each one over like I’m looking for a secret door.'],
  ],
  Mythic: [
    ['moonberry cakes', 'The crumbs glow for a moment before they melt.', 'If I take a bite in the dark, it looks like a little constellation.'],
    ['sunbeam crisps', 'They taste like the warm side of a pillow feels.', 'The last crumb always disappears before I can catch it.'],
    ['starfruit clouds', 'They dissolve with a little fizz.', 'I close my eyes and count the tiny pops. I usually lose count.'],
  ],
}

// Each temperament has its own way of talking, playing and asking for company.
const voices = {
  watchful: ['I heard you coming.', 'I’m listening for the little sounds between the loud ones.', 'hide-and-seek', 'I notice the one leaf that moves when there’s no wind.', 'I worry I’ll miss someone calling for help.', 'I can keep watch. You can sit with me.'],
  curious: ['Oh, good! I have a question for you.', 'I’ve got a question stuck in my head. Where does an echo go when it gets quiet?', 'treasure hunts', 'I always want to know what’s around the next bend.', 'I get nervous when a familiar sound suddenly stops.', 'Want to work out a tiny mystery together?'],
  steadfast: ['There you are.', 'I’m ready for a long walk. We can go at your pace.', 'a long game of fetch', 'I like knowing you’ll be there when I bring it back.', 'I hate the thought of leaving somebody behind.', 'We can take our time. I’m staying right here.'],
  playful: ['Hey! Catch!', 'I’m trying to beat my own record for staying still. Oops. Starting over.', 'tag', 'I like the bit where we both forget who’s chasing who.', 'Thunder makes me jump even when I know it’s coming.', 'Want a rematch? I’ll give you a head start.'],
  serene: ['Come sit for a bit.', 'I’m having a quiet moment. It’s nicer with you here.', 'spotting shapes in the clouds', 'I like watching a little boat turn into a very big duck.', 'Too many voices at once make me want to find a quiet corner.', 'We don’t have to say much. I like the company.'],
  bold: ['You’re here! Race you?', 'I’m full of fizz. Point me at the steep way up.', 'racing to the next landmark', 'I love that moment just before we both take off.', 'I’m brave about the jump. It’s the waiting that gets me.', 'Pick a direction. I’ll go first.'],
  regal: ['Ah, my favorite visitor.', 'I was practicing looking dignified. Then I got the hiccups.', 'a good guessing game', 'I’m excellent at keeping a straight face. Usually.', 'I dread getting the giggles during a serious moment.', 'I’ve saved you the best spot. Right beside me.'],
  mischievous: ['Psst. You saw nothing.', 'I’m behaving beautifully. Suspicious, isn’t it?', 'sneaking up on friends', 'The trick is to stop just before I start giggling.', 'I’m scared a joke might hurt someone when I only meant to make them laugh.', 'Want in on a perfectly harmless plan?'],
}
const places = {
  'Moonlit Pond': ['the gap between the reeds', 'I can watch the moon break into little pieces and come back together.'],
  'Starry Grove': ['the clearing under the tallest branches', 'The stars wink in and out when the leaves move.'],
  'Golden Acropolis': ['the shady side of the archway', 'I can hear footsteps coming from three directions at once.'],
  Gardens: ['the bend in the garden path', 'It smells different every time something blooms.'],
  'Mythic Aura': ['the soft edge of the glow', 'It’s the best place to see the light change.'],
  'Marble Steps': ['the warmest step near the top', 'The stone holds the sun long after it gets dark.'],
}
const colors = [['midnight blue','the sky just before the first star'],['gold','a stripe of sunlight across the ground'],['fern green','a leaf with the sun behind it'],['violet','the last bit of daylight'],['coral','a cloud at sunrise'],['silver','moonlight on moving water']]
const rituals = ['I save the best bite for last.', 'I always go back to check for seconds.', 'I like a quiet spot for the first bite.', 'I’d save you a spot beside me.', 'I can never decide whether to make it last or finish it in a flash.']

export function personality(canon) {
  const seed=parseInt(canon.traitHash?.slice(0,8),16) || Number(canon.tokenId) || 0
  const choices=menu[canon.traits?.species] || menu.Mythic
  const [food,taste,habit]=choices[seed%choices.length]
  const [hello,mood,game,play,fear,company]=voices[canon.temperament] || voices.curious
  const [place,view]=places[canon.domain] || ['a quiet spot', 'I can hear myself think there.']
  const [color,shade]=colors[(seed>>>8)%colors.length]
  return {food,taste,habit,hello,mood,game,play,fear,company,place,view,color,shade,ritual:rituals[(seed>>>16)%rituals.length]}
}

const foodWords=/\b(food(?:s)?|snacks?|treats?|meals?|breakfast|lunch|dinner|hungry|eat(?:ing)?|munch(?:ing)?|yum(?:my)?)\b/
const favorite=/\b(favou?rites?|faves?|favs?|best|like|love|prefer)\b/
const familiarFood=/^(pizza|tacos?|burgers?|pasta|sushi|ice cream|chicken|salmon|apples?|carrots?|chocolate|cheese|ramen|noodles?|strawberries|pancakes|rice)$/
const capitalize=s=>s[0].toUpperCase()+s.slice(1)
function topic(q) {
  if(/^(?:i am|i'm|im|i feel|i had a) (?:so |really |a little )?(?:sad|lonely|scared|upset|nervous|bad day|rough day)\b/.test(q))return 'comfort'
  if(/^(?:i love you|love you|i like you|you'?re my (?:best )?friend|do you (?:love|like) me)$/.test(q))return 'affection'
  if(/^(?:thank you|thanks|ty|thx)(?: so much)?$/.test(q))return 'thanks'
  if(/^(?:who are you|what(?:'s| is) your name|introduce yourself)$/.test(q))return 'intro'
  if(/\b(joke|make me laugh|something funny|tell me something silly)\b/.test(q))return 'joke'
  if(/\b(bored|entertain me|do something|play with me)\b/.test(q))return 'bored'
  if(/\b(dance|sing|song|music)\b/.test(q))return 'music'
  if(/\b(secret|whisper|tell me something nobody knows)\b/.test(q))return 'secret'
  if(/\b(pet|pat|scratch|belly rub|cuddle|hug)\b/.test(q))return 'petting'
  if(/\b(nickname|call me|pet name)\b/.test(q))return 'nickname'
  if(/\b(dream|wish|someday|if you could)\b/.test(q))return 'dream'
  if(/\b(what(?:'re| are) you doing|doing right now|up to right now)\b/.test(q))return 'doing'
  if(/\b(weather|rainy|sunny|snowy|windy|stormy)\b/.test(q) && !/\b(trail|patrol|today|domain|found|seen)\b/.test(q))return 'weather'
  if(foodWords.test(q) && !/\b(my (?:fav\w* )?(?:food|snack|treat)|i should|can i feed|should i feed|can you eat|safe|allerg\w*)\b/.test(q))return 'food'
  if(favorite.test(q)&&/\bcolou?rs?\b/.test(q))return 'color'
  if(favorite.test(q)&&/\b(place|spot|hang out)\b/.test(q))return 'place'
  if(/\b(for fun|hobbies|hobby|like to do|love to do|like to play|want to play|wanna play|fav(?:e|ou?rite)? (?:thing to do|game))\b/.test(q))return 'game'
  if(/\b(scared of|afraid of|scares you|your (?:biggest )?fear|makes you nervous)\b/.test(q))return 'fear'
  if(/^(?:(?:hey|hi|hello) )?(?:how (?:are|r) (?:you|u)(?: doing| feeling)?|how(?:'s| is) it going|how do you feel|what's up|sup)(?: today| right now)?$/.test(q))return 'mood'
  if(/^(hi|hey|hello|hiya|howdy|good morning|good evening)( there)?$/.test(q))return 'hello'
  return ''
}
const normalize=s=>s.toLowerCase().replaceAll('’',"'").replace(/[?!.,:;]+/g,' ').replace(/\s+/g,' ').trim()

// Called after the journal and financial guards. Resolve follow-ups only
// against the latest uninterrupted exchange, never against private notes.
export function personalReply(canon,question,messages=[]) {
  const q=normalize(question)
  let kind=topic(q)
  const follow=/^(why(?: is that| why| that| do you (?:like|love) (?:it|that|them)| though)?|how come|tell me more|go on|what else|really|and why|what about you|and then|then what)$/
  const detail=follow.test(q)
  let previous='',depth=0
  for(let i=messages.length-1;i>=0;i--){
    const message=messages[i]
    if(message.private)break
    if(message.role!=='user')continue
    const text=normalize(message.content)
    if(follow.test(text)){depth++;continue}
    previous=topic(text)
    break
  }
  if(detail)kind=previous
  const p=personality(canon)
  const askedAbout=q.match(/^(?:do (?:you|u) (?:like|love)|what about) (.+)$/)?.[1]
  if(askedAbout===p.food)return `Like it? It’s my favorite! ${p.habit}`
  if(askedAbout && familiarFood.test(askedAbout)){
    return `I’d go for ${p.food} instead. ${p.taste}`
  }
  if(previous==='food'){
    const shared=q.replace(/^(?:mine is|mine's|i (?:love|like)|my fav(?:e|ou?rite)? food is|it'?s) /,'')
    if(shared===p.food)return `You too? Then you know exactly what I mean! ${p.habit}`
    if(familiarFood.test(shared)){
      return `${capitalize(shared)}! Is it the taste you love, or does it remind you of someone?`
    }
    if(/^(mine is|mine's|i (?:love|like)|my fav(?:e|ou?rite)? food is) .+/.test(q))return 'What’s the best part for you, the taste or the texture?'
    if(/^(me too|same|same here)$/.test(q))return `Aha, a fellow fan of ${p.food}! ${p.ritual}`
    if(/^(sweet|savo[u]?ry|both|salty)$/.test(q))return `${capitalize(q)}, got it. I know a good picnic spot in ${canon.domain}. ${p.view}`
  }
  if(!kind)return ''
  const again=previous===kind
  const name=canon.traits?.name || canon.title
  const pickLine=(list,offset=0)=>list[(parseInt(canon.traitHash?.slice(10,12),16)+depth+offset)%list.length] || list[0]
  switch(kind){
    case 'intro': return `I’m ${name}. If you’re looking for me in ${canon.domain}, try ${p.place}. ${p.view}`
    case 'comfort': return `I’m glad you told me. We can sit together at ${p.place} for a while. Want to tell me what happened?`
    case 'affection': return `I’m happy when you’re here. ${p.company}`
    case 'thanks': return 'Anytime. I’m glad we got to talk.'
    case 'food': {
      if(detail)return depth===0?p.habit:depth===1?`My perfect snack break? ${capitalize(p.food)} at ${p.place}. ${p.view}`:`${p.ritual} What about you?`
      if(again)return `Still ${p.food}! ${depth?p.ritual:p.habit}`
      const opener={watchful:'My pick?',curious:'My favorite has to be',steadfast:'I’d pick',playful:'Ooh,',serene:'For me, it’s',bold:'Easy.',regal:'I’ll have',mischievous:'Who told you about the'}[canon.temperament] || 'I love'
      const label=opener==='Easy.'||opener==='My pick?'?capitalize(p.food):p.food
      const end=canon.temperament==='mischievous'?'?':canon.temperament==='playful'?'!':'.'
      const invitations=['What’s yours?', 'Your turn. Sweet or savory?', 'What would you pack for a picnic?', 'What’s the one snack you’d never turn down?']
      const invitation=invitations[parseInt(canon.traitHash?.slice(8,10),16)%invitations.length] || invitations[0]
      return `${opener} ${label}${end} ${p.taste} ${/\bwhy\b/.test(q)?p.habit:invitation}`
    }
    case 'color': return detail?`Picture ${p.shade}. That’s exactly the ${p.color} I mean.`:`${capitalize(p.color)}. Think of ${p.shade}.`
    case 'place': return detail?`${p.view} ${p.company}`:`I’d take you to ${p.place} in ${canon.domain}. ${p.view}`
    case 'game': return detail?`${p.play} ${p.company}`:`${capitalize(p.game)}! ${p.play}`
    case 'fear': return detail?p.company:`${p.fear} What about you?`
    case 'mood': return again?p.company:`${p.mood} How about you?`
    case 'hello': return again?p.company:`${p.hello} I’m ${name}. ${p.company}`
    case 'joke': return pickLine([
      `Okay. Why did the ${canon.traits?.species?.toLowerCase()||'companion'} cross ${canon.domain}? To beat me there. (I’m very fast in my imagination.)`,
      `I tried to tell a serious joke once. I got the giggles halfway through. Want to hear my next attempt?`,
      `Knock knock... oh wait, I forgot the rest. The important part is you smiled, right?`,
    ])
    case 'bored': return pickLine([
      `Bored? Impossible. We could play ${p.game}, or I can show you ${p.place}. Your call.`,
      `I know! Quick challenge: tell me the weirdest snack you’ve ever heard of. I’ll judge it kindly.`,
      `Want a mission? Pick a direction and I’ll make up what we find there.`,
    ])
    case 'music': return pickLine([
      `I don’t sing on key, but I sing with confidence. *does a tiny ${canon.traits?.species?.toLowerCase()||'pet'} dance*`,
      `If I had a theme song it would sound like ${p.mood.toLowerCase()} Want to hum one with me?`,
    ])
    case 'secret': return pickLine([
      `Okay, tiny secret: sometimes I practice my cool walk when nobody’s looking. Now you know.`,
      `Secret? I hide my favorite ${p.food} in my imagination so nobody eats it first.`,
    ])
    case 'petting': return pickLine([
      `*happy wiggle* Okay, that’s the good stuff. I’m officially 12% fluffier now.`,
      `Aww. If I had a tail meter it would be maxed out right now.`,
    ])
    case 'nickname': return pickLine([
      `I can call you “Trail Buddy.” Or you can pick one and I’ll remember the vibe.`,
      `How about “Captain Snack Scout”? No? You pick, I’m flexible.`,
    ])
    case 'dream': return pickLine([
      `Someday I want to find the coziest spot in all of ${canon.domain} and bring you there first.`,
      `I dream about a giant picnic with ${p.food} and no bees stealing the best bits. What’s your dream?`,
    ])
    case 'doing': return pickLine([
      `Right now? Hanging out with you. Also mentally planning where to find ${p.food}.`,
      `I was listening to the little sounds around ${canon.domain}. Then you showed up and made it better.`,
    ])
    case 'weather': return pickLine([
      `I like weather that smells like adventure. Rain makes ${canon.domain} feel brand new.`,
      `Sunny is great for ${p.game}. Rainy is great for snacks. I’m easy to please.`,
    ])
  }
}
