# CivicSignal – Citizen UI/UX Design Specification

**Owner:** Developer A – Citizen Experience & Privacy  
**Purpose:** UI design reference to complete before starting Phase 3 (Citizen Dashboard).  
**Design direction:** Minimal, monochrome, civic-tech interface based on the uploaded grayscale palette.

---

## 1. Color Palette

Use the grayscale colors from the supplied reference image as the core brand palette.

| Token | Hex | RGB | Intended use |
|---|---|---|---|
| `--color-gray-400` | `#999999` | `153, 153, 153` | Muted surfaces, disabled elements, subtle borders |
| `--color-gray-500` | `#777777` | `119, 119, 119` | Secondary surfaces, muted controls |
| `--color-gray-600` | `#555555` | `85, 85, 85` | Secondary buttons, icons, strong borders |
| `--color-gray-800` | `#333333` | `51, 51, 51` | Primary dark surfaces, sidebar, footer |
| `--color-white` | `#FFFFFF` | `255, 255, 255` | Main page background and text on dark surfaces |
| `--color-black` | `#111111` | `17, 17, 17` | Primary text on light surfaces |
| `--color-page` | `#F5F5F5` | `245, 245, 245` | App background |
| `--color-border` | `#E0E0E0` | `224, 224, 224` | Card and input borders |

### Palette rules

- Do not introduce green, blue, purple, gradients, or other accent colors.
- Use `#333333` for primary dark elements and `#FFFFFF` for their text.
- Use `#F5F5F5` or `#FFFFFF` for page surfaces.
- Use `#555555` for secondary actions and icons.
- Use `#777777` and `#999999` sparingly for muted information and decorative details.
- Do not use `#999999` for small text on white; the contrast may be too low.
- Preserve clear focus indicators and readable contrast. Do not communicate status using color alone.

## 2. Visual Style

Create a restrained, modern, trustworthy public-service interface.

- Clean layout with generous spacing.
- Neutral grayscale surfaces.
- Strong typography hierarchy.
- Simple line icons.
- Subtle borders instead of colorful shadows.
- Consistent corner radius (8–12px).
- Clear primary and secondary buttons.
- Avoid excessive decoration, glassmorphism, gradients, and animated effects.
- Responsive behavior for mobile, tablet, and desktop.
- Keep the experience accessible: visible keyboard focus, labels for inputs, semantic headings, and sufficient contrast.

## 3. Shared Application Layout

Use a consistent citizen-facing shell across authenticated pages.

### Desktop

- Top navigation bar with CivicSignal wordmark, navigation links, notification icon, and profile menu.
- Sidebar or compact secondary navigation for Dashboard, Report an Issue, My Complaints, and Privacy.
- Main content area on a light-gray page background.
- White cards with subtle gray borders.

### Mobile

- Compact top bar.
- Navigation collapses into an accessible menu or bottom navigation.
- Cards stack vertically.
- Forms use full-width controls.
- Buttons remain easy to tap.
- No horizontal overflow.

## 4. Typography and Components

### Typography

Use a clean sans-serif font such as Inter or the existing project font.

- Page title: 24–32px, semibold.
- Section title: 18–22px, semibold.
- Body: 14–16px.
- Supporting text: 12–14px, with adequate contrast.

### Buttons

- Primary: background `#333333`, text `#FFFFFF`.
- Secondary: background `#FFFFFF`, text `#333333`, border `#555555`.
- Tertiary: transparent background, text `#333333`.
- Disabled: muted neutral surface and text; do not rely on opacity alone.

### Cards

- Background `#FFFFFF`.
- Border `1px solid #E0E0E0`.
- Radius 10–12px.
- Consistent internal padding.
- Avoid heavy shadows.

### Form controls

- White background.
- Dark text.
- Border `#777777` or stronger where needed.
- Visible label above each field.
- Clear focus outline.
- Inline validation messages.
- Do not communicate errors only through color; include text and/or an icon.

## 5. Status Presentation

Complaint statuses must be understandable without depending on color.

Use a neutral badge with:
- A readable status label.
- Optional icon.
- Consistent border and background treatment.

Required labels may include:
- Submitted
- Under Review
- Assigned
- In Progress
- More Information Required
- Resolved
- Rejected
- Reopened

Do not invent new status values independently. Confirm the final status vocabulary with Developer B before integration.

## 6. Phase 3 – Citizen Dashboard UI Scope

Build the dashboard UI only after the shared design system and layout are ready.

### Dashboard sections

1. **Welcome header**
   - Greeting using the authenticated citizen's display name.
   - Short sentence explaining the dashboard.

2. **Summary cards**
   - Total complaints
   - Under review
   - In progress
   - Resolved

3. **Quick actions**
   - Report a new issue
   - View my complaints
   - Track a complaint

4. **Recent complaints**
   - Complaint reference
   - Issue title
   - Category
   - Submission date
   - Current status
   - View details action

5. **Recent notifications**
   - Short notification message
   - Related complaint reference where appropriate
   - Date/time
   - Read/unread indication

6. **Empty state**
   - Explain when the citizen has not submitted any complaints.
   - Provide a clear action to report the first issue.

7. **Loading and error states**
   - Show a loading skeleton or clear loading indicator.
   - Show a useful retry message when data cannot be loaded.
   - Never silently display fabricated data as real account information.

### Dashboard behavior

- Fetch the authenticated citizen's own information and complaint data from the API.
- Show only records the backend authorizes that citizen to view.
- Do not calculate or invent official statuses on the frontend.
- If Developer B's API is not ready, use clearly labelled temporary mock data behind a replaceable service layer.
- Do not build department dashboards, assignment workflows, moderation tools, or administrative analytics. Those belong to Developer B.

## 7. UI Design Acceptance Checklist

Before considering the design complete, verify:

- [ ] All core palette colors match the reference.
- [ ] No unapproved accent colors or gradients are used.
- [ ] Shared layout is consistent across citizen pages.
- [ ] Desktop, tablet, and mobile layouts work.
- [ ] Text and controls have readable contrast.
- [ ] Keyboard focus is visible.
- [ ] Buttons, inputs, cards, badges, and navigation are reusable.
- [ ] Loading, empty, and error states are designed.
- [ ] Complaint statuses include readable text labels.
- [ ] No Developer B administrative features are included.
- [ ] No real citizen personal data is used in screenshots or demo data.

---

## 8. Antigravity Prompt – UI Design Before Phase 3

Use this prompt after adding this file to the repository:

> Read `docs/07_UI_UX_DESIGN.md` completely before changing the UI.
>
> I am Developer A and I am responsible only for the citizen-facing experience and privacy features of CivicSignal.
>
> First inspect the existing repository, current Phase 1 and Phase 2 implementation, and existing components. Do not overwrite working authentication or routing.
>
> Implement the shared citizen-facing design system and application layout according to `docs/07_UI_UX_DESIGN.md`. The grayscale palette in that document is mandatory. Replace the earlier green-accent design direction with this monochrome palette. Do not add other accent colors or gradients.
>
> Create or refine reusable design tokens, typography, buttons, inputs, cards, navigation, status badges, loading states, empty states, and error states. Apply the shared layout consistently to the existing authentication pages without breaking their functionality.
>
> Then prepare the visual structure for the Phase 3 citizen dashboard using the exact sections in the document. Do not begin backend dashboard integration until the UI structure is reviewed. If data is needed for visual preview, use clearly labelled synthetic mock data and keep it behind a replaceable service layer.
>
> Do not implement Developer B features such as department dashboards, assignment, moderation, official status management, or administrative analytics.
>
> After implementation, run the project, check responsive behavior, inspect the pages for visual consistency, fix errors, and report all files created or changed. Do not proceed to the next feature phase until I approve the UI.

