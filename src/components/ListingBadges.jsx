import React from 'react'
import { useCompanionListings } from '../game/companionListings.js'
import PetPortrait from './PetPortrait.jsx'
import './listingBadges.css'

// Tiny SCUPH-palette pixel marks - our own "baby" market glyphs, never third-party logos.
function OpenSeaMark() {
  return <svg className="listing-mark" viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true">
    <path fill="#f6e6c8" d="M6 1h1v1h1v1h1v1h1v4H6z" />
    <path fill="#8fb3b8" d="M5 3h1v5H5z" />
    <path fill="#2a2333" d="M6 1h1v7H6zM2 8h8v1H2zM3 9h6v1H3z" />
    <path fill="#e8a24a" d="M2 7h8v1H2z" />
    <path fill="#8fb3b8" d="M1 10h3v1H1zM5 10h2v1H5zM8 10h3v1H8z" />
  </svg>
}

function TrixmojiMark() {
  return <svg className="listing-mark" viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true">
    <path fill="#2a2333" d="M3 1h6v1h2v2h1v4h-1v2H9v1H3v-1H1V8H0V4h1V2h2z" />
    <path fill="#f0c35c" d="M3 2h6v1h2v6H9v1H3v-1H1V3h2z" />
    <path fill="#ffe6b6" d="M3 3h6v1H3zM3 4h2v4H3z" />
    <path fill="#2a2333" d="M5 4h4v1H5zM6 5h2v1H6zM6 6h2v1H6zM6 7h2v1H6z" />
  </svg>
}

const MARKETS = [
  { venue: 'opensea', label: 'OpenSea', short: 'OS', Mark: OpenSeaMark },
  { venue: 'trixmoji', label: 'TRIXmoji', short: 'TRIX', Mark: TrixmojiMark },
]

export function ListingBadges({ tokenId, compact = false }) {
  const listings = useCompanionListings(tokenId)
  const shown = MARKETS.filter(({ venue }) => listings[venue]?.url)
  if (!shown.length) return null
  return <span className={`listing-badges${compact ? ' listing-badges-compact' : ''}`}>
    {shown.map(({ venue, label, short, Mark }) => {
      const content = <><Mark />{!compact && <span>{short}</span>}</>
      const className = `listing-badge listing-badge-${venue}`
      return listings[venue].url
        ? <a key={venue} className={className} href={listings[venue].url} target="_blank" rel="noreferrer"
            aria-label={`Listed on ${label}`} title={`Listed on ${label}`}>{content}</a>
        : <span key={venue} className={className} aria-label={`Listed on ${label}`} title={`Listed on ${label}`}>{content}</span>
    })}
  </span>
}

export default function CompanionPortrait({ pet, className = '', compact = false, showBadges = true, ...rest }) {
  return <span className={`companion-portrait-wrap${className ? ` ${className}-wrap` : ''}`}>
    <PetPortrait pet={pet} className={className} {...rest} />
    {showBadges && <ListingBadges tokenId={pet.id} compact={compact} />}
  </span>
}
