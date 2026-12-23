/* ============================================================
   KAMAL JEWELLERS — default content (single source of truth)
   Loaded by studio.html (the editor). The pages carry the same words themselves.
   The admin panel saves overrides to Supabase; the site merges
   those over these defaults. To change the live site, use the
   admin panel — not this file.
   ============================================================ */
window.KAMAL_DEFAULTS = {
  // The homepage (index.html), line by line. Studio → Homepage edits these. Each key is a data-t slot in
  // the page, which carries the same words for the first paint; tests/home.test.mjs fails if the two drift apart.
  brand:{
    google:{
      title:"Kamal Jewellers, Sadar Bazar: artificial jewellery in Delhi",
      text:"Artificial jewellery from Sadar Bazar, Delhi. Jhumka, kundan, chandbali, maang tikka. Shop 132, Main Road."
    },
    share:{
      title:"The bank has enough jewellery.",
      text:"Kamal Jewellers. Artificial jewellery, Sadar Bazar, Delhi."
    },
    menu:{
      see:"Jewellery",
      look:"Your look",
      visit:"Visit"
    },
    wear:{
      line:"Wear this one."
    },
    open:{
      line:"The bank\nhas enough\njewellery.",
      sub:"Kamal Jewellers. Artificial jewellery from Sadar Bazar, Delhi.",
      see:"See the jewellery",
      visit:"Visit the shop"
    },
    yes:{
      line:"Yes, it’s artificial.",
      p1:"Someone at the wedding will ask if it’s real. Say it’s from Sadar. The next question will be which shop.",
      p2:"The family set lives in the bank. It comes out twice a year and somebody’s aunt holds the bag all night. This one you can lend your cousin. You can forget it at the hotel and only be a little upset."
    },
    small:{
      address:"Address",
      hours:"Hours",
      call:"Call",
      follow:"Follow",
      map:"Get directions",
      wa:"WhatsApp",
      go:"Directions",
      trade:"For shops and wholesale",
      catalogue:"Catalogue"
    },
    real:{
      line:"Some of what’s at the shop",
      all:"See every variety",
      note:"Like something? Come to the shop to buy it. We don’t sell retail online."
    },
    shops:{
      line:"Buying for your shop?",
      text:"Tell us what you stock. We’ll send new designs and rates on WhatsApp.",
      wa:"WhatsApp for rates",
      call:"Call us",
      pick:"What do you stock?",
      pickSub:"Tick what you sell. We’ll write it into your WhatsApp message.",
      how:"How it works",
      steps:[
        {n:"Tell us what you stock", t:"Sets, earrings, bangles, and roughly how many a month."},
        {n:"Get designs and rates", t:"We send current designs on WhatsApp, the newest first."},
        {n:"Order, or come and see", t:"Order on WhatsApp, or pick from the shelves at the shop."}
      ],
      // empty: the page leaves these two out until Studio fills them in
      min:"",
      send:"",
      visit:"Or come and pick from the shelves.",
      cat:"Tap the designs you want rates for. We’ll write them into your WhatsApp message."
    },
    // the small window that asks once, and the switch in the header
    ask:{
      line:"Who are you buying for?",
      me:"Retail",
      meText:"For myself. I’ll come to the shop to buy.",
      shop:"Wholesale",
      shopText:"For my shop. I’d like designs and rates.",
      skip:"Just looking"
    },
    // shown in the catalogue, under the varieties
    names:{
      line:"Show me that one.",
      sub:"That works fine at our counter. It’s quicker if you know the name.",
      list:[
        {n:"Jhumka", t:"Bell-shaped earring with beads along the bottom. It should swing when you turn your head."},
        {n:"Kundan", t:"Stones set by hand in thin gold foil. In artificial kundan it’s glass and plated metal."},
        {n:"Meenakari", t:"Coloured enamel on metal. Turn the piece over. Sometimes the back is nicer than the front."},
        {n:"Polki", t:"Uncut diamond, kept close to the shape it was found in. Ours is made to look like it. It isn’t diamond."},
        {n:"Chandbali", t:"Named after the moon. A crescent, usually with pearls hanging off the bottom."},
        {n:"Haathphool", t:"Sits on the back of your hand, chained to your rings and a bracelet. Eat first, then put it on."},
        {n:"Maang tikka", t:"Hooks into your parting and sits on the forehead. Get someone else to pin it. You’ll never get it straight yourself."}
      ]
    },
    look:{
      line:"Now show yours.",
      sub:"Take one photo of your whole outfit, pick a template and make it yours. Tap your jewellery in the photo and we’ll bring it up close.",
      take:"Take a photo",
      pick:"Choose a photo",
      kinds:"Template",
      t1:"Heritage",
      t2:"Minimal",
      t3:"Designer",
      post:"Post",
      story:"Story",
      tab1:"Words",
      tab2:"Colours",
      tab3:"Layout",
      label:"Your words",
      hint:"Drag the photo, the close-up or the words to move them. Tap your jewellery to choose what the close-up shows.",
      zoom:"Zoom the photo",
      lens:"Show the close-up",
      share:"Share",
      save:"Save picture",
      note:"Your photo stays on your phone. It isn’t uploaded.",
      ideas:[
        "My sister’s sangeet",
        "Wore it to office. No regrets.",
        "Everyone asked."
      ]
    },
    visit:{
      buy:"For yourself? We sell at the counter only, so come and try it on.",
      line:"Main Road, Sadar Bazar",
      find:"Brown board, right next to American Tourister."
    },
    foot:{
      line:"Kamal means lotus, which is why there’s one in the logo. The big lotus on this page is a drawing, so please don’t ask for it at the counter."
    }
  },
  // Google text of the old trade page. Not shown anywhere since December 2026; the homepage has brand.google and brand.share.
  seo:{
    title:"Kamal Jewellers — Bridal, Kundan & Polki Jewellery · Sadar Bazar, Delhi",
    description:"Kamal Jewellers, Sadar Bazar, Delhi. Handcrafted bridal, kundan & polki, statement earrings and the viral pieces breaking the internet — made to bring out your inner radiance."
  },
  // Top announcement strip — flip on for launches, festivals, offers
  announcement:{
    enabled:false,
    text:"✦ Now open in Sadar Bazar — visit us for the new bridal season",
    link:""
  },
  hero:{
    eyebrow:"Est. in the heart of Old Delhi",
    title:"Worn like water,",
    titleEm:"treasured like time.",
    sub:"Handcrafted bridal, kundan & polki, and the pieces breaking the internet — each one made to bring out your inner radiance."
  },
  intro:{
    text:"We believe jewellery should move with you — catching light like ripples on still water, alive against the skin, never static, never ordinary.",
    highlight:"move with you"
  },
  instagram:"https://linktr.ee/kamaljewellers_instagram",
  contact:{
    addressHtml:"132, Main Road, Sadar Bazar,<br/>Delhi — 110006",
    phone1:"+91 99999 25670",
    phone2:"+91 98119 07365",
    whatsapp:"+91 99999 25670",
    hours:"Mon – Sat · 11 AM – 8 PM",
    instaLabel:"@kamaljewellers · Instagram ↗",
    mapUrl:"https://www.google.com/maps/place/Kamal+Jewellers/@28.6578042,77.2151573,17z",
    footerBrand:"Where heritage craftsmanship meets the pieces everyone's saving on their feeds. Crafted from fine materials to bring out your inner radiance."
  },
  reviews:[
    {t:"The quality and creativity are flawless — one can see the care and detail in every part.", w:"Verified Customer"},
    {t:"Excellent quality and an incredibly wide variety of beautiful imitation jewellery.", w:"Verified Customer"},
    {t:"Such an enjoyable shopping experience with wonderful customer service.", w:"Verified Customer"}
  ],
  saleItems:[],
  // Flash sale section heading (shown only when there are active sale items)
  saleHead:{eyebrow:"Limited pieces · While stocks last", title:"Sale now on"},
  // Global "See Catalogue" pill above The Collections; per-collection overrides in each collection
  catalogueLabel:"See Catalogue",
  catalogueUrl:"",
  // Homepage video strip — one wide YouTube feature (70%) + one vertical
  // Instagram reel (30%). Both are link-driven and set from Studio → Videos.
  // The YouTube thumbnail is derived from the video URL automatically (no API
  // key needed); Instagram gives no public thumbnail, so that one is uploaded.
  videoSection:{
    enabled:true,
    eyebrow:"On screen",
    title:"Latest from the studio",
    youtubeUrl:"",
    youtubeCaption:"Our newest film",
    youtubeClip:"",      // optional short muted mp4 — silent preview instead of a still
    reelUrl:"",
    reelThumb:"",
    reelClip:"",         // Instagram gives no thumbnail, so a clip is the easiest fix
    reelCaption:"Latest reel"
  },
  // Homepage "Check our catalogue" showcase — replaces the old tile grid and
  // previews the /catalogue link page with a fan of its own photos.
  catalogueBox:{
    eyebrow:"Everything in one place",
    title:"Check our catalogue",
    text:"Every collection, every look — browse the full catalogue in one place.",
    cta:"Open the catalogue",
    url:""
  },
  // Tile (collection grid card) visual style — all editable from Studio → Settings
  tileStyle:{
    headingFont:'Cormorant Garamond',  // 'Cormorant Garamond' | 'Jost'
    headingWeight:500,                 // 100 200 300 400 500 600 — bolder holds up against busy photos
    headingSize:'',                    // empty = site default clamp
    headingGradient:true,              // false = use headingColor as a flat colour
    headingColor:'#f3ead7',
    numColor:'rgba(255,255,255,0.5)',
    enterColor:'#f4d784',
    borderColor:'rgba(255,255,255,0.12)',
    borderWidth:1,
    borderRadius:20,
    glassOpacity:0.05,                 // tile background rgba(255,255,255, X)
    overlayStrength:0.82               // bottom gradient max opacity
  },
  // Online shop launch. Until shopOpen is true the sale, product pages and bag sit behind a
  // "launching soon" board with a launch-list form. date: "2027-01-30" or "2027-01-30T11:00" (IST),
  // optional, shows a countdown. Empty title/text use the built-in wording.
  launch:{ shopOpen:false, date:'', title:'', text:'' },
  // Welcome lead-capture popup. frequency: once | day | week | session | always
  leadPopup:{
    enabled:true, delaySec:1, frequency:'once',
    eyebrow:"Welcome to Kamal Jewellers",
    heading:"Get our latest looks & offers",
    intro:"Leave your details and we'll send you new arrivals, viral pieces and sale alerts first. Takes 10 seconds.",
    btnLabel:"Keep me posted"
  },
  // The catalogue page, live at kamaljewellers.shop/catalogue — put this URL in your Instagram bio.
  // Edited from Studio → Catalogue. Each entry is a type of jewellery: a name, photos, and optionally a page
  // elsewhere. catalogue.js joins these with the collections below and Karamkaro's designs when names match.
  linkTree:{
    title:"What are you looking for?",
    sub:"Pick a variety and tap the samples you like. We’ll take it from there.",
    samples:6,        // how many photos of a variety a visitor is shown at first
    insta:{},         // each variety's own Instagram page, by its plain name (varieties.js)
    links:[
      {id:"lt-collections", label:"Explore All Collections", url:"https://kamaljewellers.shop", images:[]},
      {id:"lt-catalogue",   label:"Full Catalogue",           url:"https://linktr.ee/kamaljewellers_instagram", images:[]},
      {id:"lt-whatsapp",    label:"WhatsApp Us",               url:"https://wa.me/919999925670", images:[]},
      {id:"lt-visit",       label:"Visit Our Store",           url:"https://www.google.com/maps/place/Kamal+Jewellers/@28.6578042,77.2151573,17z", images:[]}
    ]
  },
  // Store photos shown in the "Visit our atelier" carousel.
  // Entries: { url, focal:{x,y}, caption }. Empty = fall back to storefront.jpg.
  storeImages:[],
  // Site-wide motion. level: full | calm | off. calm = text/line reveals only
  // (no cursor glints, drift or auto-play). Visitors with reduced-motion set
  // always get off, and low-end phones are capped at calm — see motion.js.
  motion:{level:'full', ribbon:true, openNow:true, ribbonWords:'Bridal, Kundan & Polki, Western, Viral Reels, Handcrafted in Sadar Bazar'},
  // Each collection's `images` entries are objects: { url, title, text, side }
  // (side: "" auto-alternate | "left" | "right" — which side the text sits on).
  // Plain URL strings from older saves are still accepted and auto-upgraded.
  collections:[
    {id:"western", name:"Western Jewellery", tag:"Effortless modern lines",
     desc:"Sleek, contemporary silhouettes for the everyday icon.",
     lede:"Minimal yet magnetic — pieces designed for boardrooms, brunches and the long way home. Crafted from fine materials to bring out your inner radiance, every line is drawn to flatter the modern silhouette.",
     c1:"#2a2e33",c2:"#0d0f12",images:[]},
    {id:"bridal", name:"Bridal Elegance", tag:"For the day you remember forever",
     desc:"Heirloom-worthy sets that carry a lifetime of meaning.",
     lede:"The weight of tradition, the lightness of love. Each bridal suite is layered like a ceremony itself — gold upon gold, pearl upon pearl — built to be photographed, remembered, and passed down.",
     c1:"#5a1626",c2:"#1a0a0e",images:[]},
    {id:"kundan", name:"Kundan & Polki Sets", tag:"Uncut brilliance",
     desc:"The ancient art of glass-set gold, reborn.",
     lede:"Polki keeps the diamond raw and honest; kundan frames it in mirror-bright gold. Together they hold light the way still water holds the sky — quietly, completely.",
     c1:"#6b5418",c2:"#19130a",images:[]},
    {id:"earrings", name:"Statement Earrings", tag:"Let them do the talking",
     desc:"Chandbalis, jhumkas and sculptural drops.",
     lede:"From a whisper of a stud to a cascade that grazes the shoulder — earrings that frame the face and finish the story. Movement is the point: they sway, they catch, they shimmer.",
     c1:"#33491f",c2:"#0f150a",images:[]},
    {id:"rings", name:"Royal Rings", tag:"Worn like a crown, for the hand",
     desc:"Cocktail stones and regal bands.",
     lede:"A single ring can change a posture. These are made to be noticed across a room — generous stones, architectural settings, and gold with the depth of late-afternoon sun.",
     c1:"#4a2f12",c2:"#160d06",images:[]},
    {id:"bracelets", name:"Antique Bracelets", tag:"Time-worn warmth",
     desc:"Hand-finished kadas with old-world soul.",
     lede:"Oxidised, textured, deliberately imperfect — antique finishes that feel inherited, not bought. They stack, they layer, they tell the kind of story that takes generations to write.",
     c1:"#3d3322",c2:"#13100a",images:[]},
    {id:"viral", name:"Viral Reel Looks", tag:"The ones you keep saving",
     desc:"Curated trending pieces, straight off the feed.",
     lede:"The exact looks lighting up your reels — hand-picked, in stock, and ready before the trend fades. If it's everywhere right now, it's probably here, waiting.",
     c1:"#5a2348",c2:"#160a13",images:[]},
    {id:"popculture", name:"Pop-Culture Inspired", tag:"Screen to skin",
     desc:"Pieces echoing the moments everyone's talking about.",
     lede:"Inspired by the films, the music, the moments — wearable nods to the culture you love, reinterpreted in gold and stone with a wink and a whole lot of craft.",
     c1:"#1f3d4a",c2:"#0a1316",images:[]},
    {id:"mangalsutra", name:"Designer Mangalsutras", tag:"Sacred, reimagined",
     desc:"Tradition rewritten for the modern wearer.",
     lede:"The thread that binds, drawn anew — slimmer chains, contemporary pendants, everyday-wearable sanctity. A vow you'll actually want to wear, every single day.",
     c1:"#2a1633",c2:"#0d0712",images:[]},
    {id:"hair", name:"Luxury Hair Accessories", tag:"Crown the look",
     desc:"Maang tikkas, pins and bridal headpieces.",
     lede:"The finishing flourish — pieces that turn an updo into an entrance. Light enough to forget, brilliant enough to remember, made to catch the light with every turn of the head.",
     c1:"#4a3a12",c2:"#161106",images:[]}
  ]
};
