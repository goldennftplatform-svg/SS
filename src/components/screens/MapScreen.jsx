import React from 'react'

export default function MapScreen({Region, ...props}){
  return <div>
    <div className="section-title"><h2>Campaign Map</h2><span className="badge">South Sound Adventure</span></div>
    <div className="panel-card" style={{padding:0,overflow:'hidden'}}>
      <Region {...props} embedded />
    </div>
  </div>
}
