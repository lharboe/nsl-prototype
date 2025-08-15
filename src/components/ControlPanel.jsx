import { useState, useEffect } from 'react'
import './ControlPanel.css'

function ControlPanel() {
  const [scrimFilterBlur, setScrimFilterBlur] = useState(40)
  const [backdropFilterBlur, setBackdropFilterBlur] = useState(20)
  const [cornerRadius, setCornerRadius] = useState(72)
  const [scrimPadding, setScrimPadding] = useState(48)
  const [scrimOpacity, setScrimOpacity] = useState(0.8)
  const [toolbarEnabled, setToolbarEnabled] = useState(false)

  // Update CSS variables when slider values change
  useEffect(() => {
    document.documentElement.style.setProperty('--scrim-filter-blur', `${scrimFilterBlur}px`)
    document.documentElement.style.setProperty('--scrim-backdrop-filter-blur', `${backdropFilterBlur}px`)
    document.documentElement.style.setProperty('--scrim-corner-radius', `${cornerRadius}px`)
    document.documentElement.style.setProperty('--scrim-padding', `${scrimPadding}px`)
    document.documentElement.style.setProperty('--scrim-opacity', scrimOpacity.toString())
  }, [scrimFilterBlur, backdropFilterBlur, cornerRadius, scrimPadding, scrimOpacity])

  // Control toolbar visibility
  useEffect(() => {
    // Try to find the toolbar element
    let toolbar = document.querySelector('.chat-toolbar')
    
    // If not found immediately, try again after a short delay
    if (!toolbar) {
      setTimeout(() => {
        toolbar = document.querySelector('.chat-toolbar')
        if (toolbar) {
          updateToolbarVisibility(toolbar)
        }
      }, 100)
    } else {
      updateToolbarVisibility(toolbar)
    }
  }, [toolbarEnabled])

  const updateToolbarVisibility = (toolbar) => {
    console.log('Updating toolbar visibility:', toolbar, 'Enabled:', toolbarEnabled)
    
    if (toolbarEnabled) {
      toolbar.style.setProperty('display', '', 'important')
      console.log('Toolbar shown')
    } else {
      toolbar.style.setProperty('display', 'none', 'important')
      console.log('Toolbar hidden')
    }
  }

  return (
    <div className="control-panel">
      <div className="control-header">
        <span>Scrim</span>
      </div>
      
      <div className="control-group">
        <label htmlFor="scrim-filter-blur">Filter Blur: {scrimFilterBlur}px</label>
        <input
          id="scrim-filter-blur"
          type="range"
          min="0"
          max="200"
          value={scrimFilterBlur}
          onChange={(e) => setScrimFilterBlur(parseInt(e.target.value))}
          className="control-slider"
        />
      </div>

      <div className="control-group">
        <label htmlFor="backdrop-filter-blur">Backdrop Blur: {backdropFilterBlur}px</label>
        <input
          id="backdrop-filter-blur"
          type="range"
          min="0"
          max="200"
          value={backdropFilterBlur}
          onChange={(e) => setBackdropFilterBlur(parseInt(e.target.value))}
          className="control-slider"
        />
      </div>

      <div className="control-group">
        <label htmlFor="corner-radius">Corner Radius: {cornerRadius}px</label>
        <input
          id="corner-radius"
          type="range"
          min="0"
          max="500"
          value={cornerRadius}
          onChange={(e) => setCornerRadius(parseInt(e.target.value))}
          className="control-slider"
        />
      </div>

      <div className="control-group">
        <label htmlFor="scrim-padding">Padding: {scrimPadding}px</label>
        <input
          id="scrim-padding"
          type="range"
          min="0"
          max="200"
          value={scrimPadding}
          onChange={(e) => setScrimPadding(parseInt(e.target.value))}
          className="control-slider"
        />
      </div>

      <div className="control-group">
        <label htmlFor="scrim-opacity">Opacity: {scrimOpacity.toFixed(2)}</label>
        <input
          id="scrim-opacity"
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={scrimOpacity}
          onChange={(e) => setScrimOpacity(parseFloat(e.target.value))}
          className="control-slider"
        />
      </div>

      {/* Toolbar Section */}
      <div className="control-section">
        <div className="section-header">Toolbar</div>
        <div className="control-group">
          <label htmlFor="toolbar-enable">
            <input
              id="toolbar-enable"
              type="checkbox"
              className="control-checkbox"
              checked={toolbarEnabled}
              onChange={(e) => setToolbarEnabled(e.target.checked)}
            />
            Enable
          </label>
        </div>
      </div>
    </div>
  )
}

export default ControlPanel
