import { useEffect } from 'react'
import { gsap } from 'gsap'
import './ChatToolbar.css'

function ChatToolbar({ isToolbarExpanded, setIsToolbarExpanded }) {
  // Run toolbar animation whenever isToolbarExpanded becomes true
  useEffect(() => {
    if (isToolbarExpanded) {
      const toolbarItems = document.querySelectorAll('.toolbar-item')
      const tl = gsap.timeline()
      
      // Create staggered bounce for each item with bounce then settle in arc
      toolbarItems.forEach((item, index) => {
        const totalItems = toolbarItems.length
        const normalizedIndex = index / (totalItems - 1)
        
        // Bounce height
        const bounceHeight = 25
        const y = -bounceHeight * (1 - Math.pow(2 * normalizedIndex - 1, 2)) - 20
        
        // Final arc position (subtle)
        const arcHeight = 8
        const finalY = -arcHeight * (1 - Math.pow(2 * normalizedIndex - 1, 2))
        
        tl.to(item, 0.02, {
          transformOrigin: "50% 100%",
          scaleY: 1,
          yoyo: true,
          repeat: 1
        }, index * 0.05)
        .to(item, 0.15, {
          y: y, // Bounce in arc
          ease: "circ.out",
          yoyo: true,
          repeat: 1
        }, index * 0.05)
        .to(item, 0.2, {
          y: finalY, // Settle in subtle arc
          ease: "power2.out"
        }, index * 0.05 + 0.3) // Start after bounce completes
      })
    }
  }, [isToolbarExpanded])

  return (
    <div 
      className={`chat-toolbar ${isToolbarExpanded ? 'expanded' : 'collapsed'}`} 
      onClick={() => {
        setIsToolbarExpanded(!isToolbarExpanded)
      }}
    >
      <div className="toolbar-item"><span className="item-label">🎨</span></div>
      <div className="toolbar-item"><span className="item-label">✏️</span></div>
      <div className="toolbar-item"><span className="item-label">🔍</span></div>
      <div className="toolbar-item"><span className="item-label">💾</span></div>
      <div className="toolbar-item"><span className="item-label">⚙️</span></div>
    </div>
  )
}

export default ChatToolbar

