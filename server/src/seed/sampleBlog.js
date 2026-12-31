/**
 * Placeholder blog articles so the Blog section can be previewed.
 * General guidance only; no claims about KASHÉ products. Cover photos: Unsplash (free licence).
 *   npm run samples:blog             -> add / refresh sample articles
 *   npm run samples:blog -- --remove -> delete them
 */
const connectDB = require('../config/db');
const Post = require('../models/Post');

const cover = (id, alt) => ({ url: `https://images.unsplash.com/photo-${id}?w=1600&q=80&auto=format&fit=crop`, alt });
const daysAgo = (n) => new Date(Date.now() - n * 86400000);

const POSTS = [
  {
    title: 'Finding Your Signature Scent: A Guide to Fragrance Families',
    tags: ['Fragrance', 'Guides'], featured: true, date: daysAgo(3),
    excerpt: 'Floral, woody, fresh or warm? A simple guide to fragrance families and notes to help you discover the scents that feel most like you.',
    cover: cover('1612293905607-b003de9e54fb', 'Lighting a candle in an amber glass jar'),
    content: `Choosing a fragrance can feel personal and a little overwhelming. The good news is that most scents belong to a handful of **fragrance families**. Once you know which families you are drawn to, finding new favourites becomes much easier.

## The main fragrance families

### Floral
Rose, jasmine, peony and tuberose. Floral scents feel romantic and soft, and can range from fresh and dewy to rich and heady.

### Woody
Sandalwood, cedar, vetiver and oud. Woody scents feel grounding, warm and quietly elegant, and are perfect for slow evenings.

### Fresh
Citrus, green leaves, sea air and clean linen. Fresh scents feel bright and uplifting, and work well during the day.

### Gourmand
Vanilla, caramel, tonka and coffee. Gourmand scents are comforting and cosy, like a warm kitchen.

### Warm and amber
Amber, resins and spices such as cinnamon and cardamom. These scents feel rich, enveloping and a little luxurious.

## Understanding notes

Most fragrances are built in three layers:

- **Top notes** are what you notice first. They are often bright and fade the fastest.
- **Heart notes** form the character of the scent once it settles.
- **Base notes** are the deep, lasting foundation, such as woods, musk and vanilla.

> A beautiful fragrance unfolds over time, just like a memory.

## How to find yours

Think about the moments you love: a walk after rain, a cup of chai, fresh flowers on a table. The scents connected to those memories are a wonderful place to begin. Try one family at a time, and notice how each one makes you feel.`,
  },
  {
    title: 'How to Burn a Candle Beautifully: A Simple Care Guide',
    tags: ['Candle care', 'Guides'], date: daysAgo(10),
    excerpt: 'A few small habits help your candle burn evenly, last longer and fill your room with fragrance. Here is everything you need to know.',
    cover: cover('1613068431228-8cb6a1e92573', 'Lit white pillar candles with eucalyptus leaves'),
    content: `A candle is a small luxury, and a little care helps you enjoy every hour of it. These simple habits help your candle burn cleanly and evenly.

## The first burn matters most

Wax has a *memory*. The first time you light a candle, let it burn until the melted wax reaches the edges of the container. This usually takes one to three hours, depending on the size. If you blow it out too early, the candle may "tunnel" and burn down the middle on later burns.

## Trim the wick every time

Before each burn, trim the wick to about **5 mm**. A trimmed wick gives a calm, steady flame and helps prevent smoke and soot on the glass.

## Give it the right spot

- Place your candle on a flat, heat-resistant surface.
- Keep it away from open windows, fans and air-conditioner vents, which make the flame flicker and burn unevenly.
- Keep it out of reach of children and pets.

## Know when to stop

- Avoid burning a candle for more than about **four hours** at a time. Let it cool before relighting.
- Stop using a container candle when about **1 cm of wax** remains at the bottom.

## Put it out gently

A candle snuffer, or gently dipping the wick into the melted wax and lifting it back up, puts out the flame without smoke.

---

**Never leave a burning candle unattended.** A few mindful habits keep every burn safe and beautiful.`,
  },
  {
    title: 'The Art of Gifting a Candle',
    tags: ['Gifting'], date: daysAgo(17),
    excerpt: 'A candle is one of the most thoughtful gifts you can give. Here is how to choose the right scent and make the moment feel special.',
    cover: cover('1760804876257-f073f77f2bcf', 'A white candle in an open gift box'),
    content: `There is something quietly meaningful about gifting a candle. It is a gift of atmosphere: calm evenings, warm conversations and a home that feels cared for.

## Choose a scent for the person

- **For someone who loves calm:** soft florals or gentle woods.
- **For the host who loves to entertain:** warm, inviting notes such as amber, spice or vanilla.
- **For a fresh start**, like a new home or a new job: bright citrus or clean, airy scents.
- **When you are unsure:** a balanced woody or warm scent is loved by almost everyone.

## Think about the occasion

Candles make thoughtful gifts for housewarmings, birthdays, weddings, festivals like Diwali, thank-yous and "just because" moments. A candle in a beautiful vessel continues to be useful long after the wax is gone.

## Make it personal

1. Add a handwritten note. A few words make any gift unforgettable.
2. Pair the candle with something small, such as a box of sweets, a book or fresh flowers.
3. Mention the scent in your note, and why it reminded you of them.

> The best gifts are not the most expensive. They are the most thoughtful.`,
  },
  {
    title: 'Scenting Your Home, Room by Room',
    tags: ['Home fragrance', 'Guides'], date: daysAgo(26),
    excerpt: 'Every room has its own mood. Discover how to choose fragrances for your living room, bedroom, kitchen and more, and when to use candles, diffusers or wax melts.',
    cover: cover('1766984702326-1340e8dd38f0', 'Amber glass reed diffuser with natural reeds'),
    content: `Fragrance is one of the simplest ways to change how a space feels. Think of it as decorating with scent.

## Living room: warm and welcoming

This is where you gather and unwind. Warm woods, amber and soft spice make the room feel inviting, especially in the evening.

## Bedroom: soft and calm

Choose gentle, quiet scents such as lavender, soft florals or clean musk. Many people find softer fragrances more relaxing at the end of the day.

## Kitchen: fresh and bright

Fresh citrus, herbs and green notes feel clean and uplifting, and pair well with the natural aromas of cooking.

## Bathroom: clean and spa-like

Eucalyptus, fresh linen and light florals bring a calm, spa-like feeling.

## Candles, diffusers or wax melts?

- **Candles** add fragrance *and* the warm glow of a flame. They are perfect for evenings and special moments.
- **Reed diffusers** give gentle, flame-free fragrance all day long. They are ideal for hallways, bathrooms and work desks.
- **Wax melts** let you change scents easily in a warmer, and are a lovely way to try new fragrances.

> Layer gently: one main scent per room keeps your home feeling calm rather than crowded.`,
  },
  {
    title: 'Creating a Slow Evening Ritual',
    tags: ['Lifestyle'], date: daysAgo(34),
    excerpt: 'In a busy week, a simple evening ritual can help you slow down. Here is a gentle, five-step routine built around light, scent and stillness.',
    cover: cover('1476900164809-ff19b8ae5968', 'Lit candles glowing in a dark room'),
    content: `Our days move quickly. A small evening ritual is a way of telling yourself: *the day is done, and now it is time to rest.*

## A five-step ritual

1. **Dim the lights.** Switch off the brightest lamps and let the room soften.
2. **Light a candle.** Choose a scent that feels calming to you, and take a moment to notice it.
3. **Put the phone away.** Even twenty minutes without a screen can feel refreshing.
4. **Do one quiet thing.** Read a few pages, stretch, write in a journal or enjoy a cup of tea.
5. **End gently.** Extinguish your candle mindfully and carry that calm with you.

## Make it yours

There is no right way to do this. The ritual works best when it feels natural and unhurried. Over time, simply lighting your candle can become a signal to slow down.

> Fragrance is more than a scent; it is a feeling, a memory and an experience.`,
  },
];

async function add() {
  let n = 0;
  for (const p of POSTS) {
    const doc = {
      title: p.title, excerpt: p.excerpt, content: p.content, coverImage: p.cover, author: 'KASHÉ', tags: p.tags,
      status: 'published', publishedAt: p.date, isFeatured: !!p.featured, isSample: true,
    };
    const existing = await Post.findOne({ title: p.title, isSample: true });
    if (existing) { existing.set(doc); await existing.save(); } else await Post.create(doc);
    n++;
  }
  console.log(`Sample blog ready: ${n} articles`);
}

async function remove() {
  const { deletedCount } = await Post.deleteMany({ isSample: true });
  console.log(`Removed ${deletedCount} sample articles`);
}

(async () => {
  await connectDB();
  await (process.argv.includes('--remove') ? remove() : add());
  process.exit(0);
})().catch((e) => { console.error(e.message); process.exit(1); });
