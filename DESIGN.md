# Portfolio Design System

## North Star

The portfolio is a living interaction casefile: dark, editorial and technically expressive without feeling like a game interface. It should help a product design recruiter scan decisions quickly while giving an IME reviewer enough visual and technical depth to understand the work.

## Audience

- Primary: interaction design, product design and AI product experience recruiters at mainland technology companies.
- Secondary: PolyU MScIME admissions reviewers.

## Principles

1. Lead with product thinking, then show craft and implementation evidence.
2. Use real interfaces and honest prototype status; never invent metrics or outcomes.
3. Use deep emerald as the global spatial identity while each case study retains one restrained accent colour.
4. Motion must clarify hierarchy and progress, not delay access to content.
5. At 390px, every key action and caption must remain legible without horizontal scrolling.

## Foundations

### Colour

- Page: `#030806`
- Surface: `#07110D`
- Line: `#183128`
- Primary text: `#EAF5EF`
- Secondary text: `#93A89D`
- Observatory emerald: `#0D5C45`
- Signal mint: `#79E6B5`
- Product case graphite: `#11140C`
- Product case lime: `#D8E85C`
- Project accents: Fandom MBTI `#D8E85C`, Oyster `#65D5FF`, Divine `#82D3A2`, Liquidity `#F2C230`, Traces `#C58CFF`.

The home page remains near-black with an emerald nebula field. Project accents identify individual project cores and small information labels; they do not replace body text.

### Typography

- Display: Helvetica Neue, Helvetica, Arial, sans-serif.
- Body: Helvetica Neue, Helvetica, Arial, system sans-serif.
- Metadata: SFMono-Regular, Consolas, Liberation Mono, monospace.
- Display text uses tight tracking and compact leading. Body copy stays between 60 and 75 characters per line when practical.

### Shape and spacing

- Case cards and media use a 16px corner radius.
- Buttons and statuses use pill geometry.
- Main content width is 80rem with 20px mobile and 32px desktop gutters.
- Repeated card groups use equal heights and aligned internal anchors.

## Components

### Header

Sticky, translucent and quiet. The identity stays left; About, Work and Contact remain available without competing with the page title.

### Observatory entry and hero

The entry poster offers two distinct paths: enter the WebGL observatory or move directly to selected work. The primary hero title remains two lines and readable HTML content stays above the visual field.

### Project observations

Five project observations appear in the order Fandom MBTI, Divine Echo, Traces of Evaluation, Liquidity Compensation Operation and Oyster Reef Revival. Real project images and DOM links remain available when WebGL is disabled.

### Case studies

Every case starts with title, Type, Date, Role and a concise summary. Sections reveal on scroll and connect through a timeline. Product screenshots retain a consistent phone ratio and never imitate unavailable product data.

## Motion

- Scroll progress drives camera travel through the project field via GSAP ScrollTrigger.
- Project focus transitions last about 600ms and communicate navigation into a case study.
- The scene uses 20,000 star particles on desktop and 6,000 on mobile, with DPR capped at 1.5 and 1 respectively.
- `prefers-reduced-motion`, unavailable WebGL and context loss switch to the static emerald field with full DOM content.

## Responsive behaviour

- 1440px: complete WebGL field, asymmetric project observations and desktop bloom.
- 768px: full content layout with a lighter renderer path.
- 390px: one-column observations, 6,000 particles, DPR 1 and a compact entry poster without horizontal overflow.

## Content rules

- English is the primary site language; authentic Chinese Mini Program screenshots remain unchanged.
- Use `Working prototype` when a project has not formally launched.
- Do not claim user volume, conversion, retention or commercial impact without evidence.
- Liquidity is described as a `3D narrative game prototype`; games are supporting evidence, not the portfolio positioning.
