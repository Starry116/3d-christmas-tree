import { readFileSync, existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { OWNERSHIP, type OwnerId } from '../src/core/ownership'

const owners = Object.keys(OWNERSHIP) as OwnerId[]

describe('ownership', () => {
  it('lists real files and keeps the lists disjoint', () => {
    const seen = new Map<string, OwnerId>()
    for (const owner of owners) {
      for (const path of OWNERSHIP[owner]) {
        expect(existsSync(path), path).toBe(true)
        expect(seen.has(path), `${path} is listed twice`).toBe(false)
        seen.set(path, owner)
      }
    }
  })

  it('stamps agent source files with their owner', () => {
    for (const owner of owners) {
      if (owner === 'controller') continue
      for (const path of OWNERSHIP[owner]) {
        if (!path.startsWith('src/')) continue
        const text = readFileSync(path, 'utf8')
        expect(text, path).toContain(`OWNER: ${owner}`)
      }
    }
  })

  it('keeps timers and the reference video out of the app source', () => {
    const videoSuffix = `.${'mp4'}`
    const videoTag = `<${'video'}`
    const files = owners.flatMap((owner) => [...OWNERSHIP[owner]])
    for (const path of files) {
      if (!path.startsWith('src/') && path !== 'index.html') continue
      const text = readFileSync(path, 'utf8')
      expect(text, path).not.toMatch(/\bsetTimeout\s*\(/)
      expect(text, path).not.toMatch(/\bsetInterval\s*\(/)
      expect(text.toLowerCase(), path).not.toContain(videoSuffix)
      expect(text.toLowerCase(), path).not.toContain(videoTag)
    }
  })
})
