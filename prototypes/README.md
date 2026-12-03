# Prototypes

> Created by `/explore`, `/prototype`, `/hybrid-prototype` skills

## Structure
```
prototypes/
├── concept-01-space-shooter/
│   ├── report.md
│   ├── src/
│   └── assets/
├── concept-02-platformer/
│   └── ...
└── README.md (this file)
```

## Prototype Report Template
- **Concept**: One-paragraph pitch
- **Core Loop**: 30-second fun test
- **Technical Risk**: Unknowns to validate
- **Art Direction**: Moodboard / style test
- **Verdict**: `KILL` | `PARK` | `PROCEED` → `/map-systems`
- **Next Steps**: If PROCEED, which workflow (Hybrid/Full OCGS)

## Cleanup Policy
- Prototypes are **throwaway** — no code graduates directly
- Only **learnings** and **approved concepts** move forward
- Archive after decision: `git tag prototype/<name>-<verdict>-<date>`
