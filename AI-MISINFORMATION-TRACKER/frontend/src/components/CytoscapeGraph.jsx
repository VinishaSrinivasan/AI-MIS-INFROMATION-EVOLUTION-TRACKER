import React, { useEffect, useRef } from 'react';
import cytoscape from 'cytoscape';

const CytoscapeGraph = ({ elements, onNodeClick }) => {
  const containerRef = useRef(null);
  const cyRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || !elements || elements.length === 0) return;

    // Initialize Cytoscape
    const cy = cytoscape({
      container: containerRef.current,
      elements: elements,
      style: [
        {
          selector: 'node',
          style: {
            'label': 'data(label)',
            'background-color': 'data(color)',
            'width': 'data(size)',
            'height': 'data(size)',
            'color': '#ffffff',
            'font-size': '11px',
            'font-family': 'monospace',
            'text-valign': 'bottom',
            'text-margin-y': 6,
            'text-outline-width': 2,
            'text-outline-color': '#0a0d14',
            'border-width': 2,
            'border-color': 'rgba(255, 255, 255, 0.2)'
          }
        },
        {
          selector: 'edge',
          style: {
            'width': 2,
            'line-color': 'rgba(139, 92, 246, 0.4)',
            'target-arrow-color': 'rgba(139, 92, 246, 0.7)',
            'target-arrow-shape': 'triangle',
            'curve-style': 'bezier',
            'label': 'data(label)',
            'font-size': '9px',
            'color': '#9ca3af',
            'text-rotation': 'autorotate',
            'text-margin-y': -8
          }
        },
        {
          selector: ':selected',
          style: {
            'border-width': 4,
            'border-color': '#38bdf8',
            'shadow-blur': 15,
            'shadow-color': '#38bdf8',
            'shadow-opacity': 0.8
          }
        }
      ],
      layout: {
        name: 'cose',
        animate: true,
        animationDuration: 800,
        nodeRepulsion: 4500,
        idealEdgeLength: 120,
        gravity: 0.25,
        numIter: 500
      },
      userZoomingEnabled: true,
      userPanningEnabled: true
    });

    // Node click handler
    cy.on('tap', 'node', (evt) => {
      const node = evt.target;
      if (onNodeClick) {
        onNodeClick(node.data());
      }
    });

    cyRef.current = cy;

    return () => {
      cy.destroy();
    };
  }, [elements, onNodeClick]);

  const handleZoomIn = () => cyRef.current && cyRef.current.zoom(cyRef.current.zoom() * 1.25);
  const handleZoomOut = () => cyRef.current && cyRef.current.zoom(cyRef.current.zoom() * 0.8);
  const handleFit = () => cyRef.current && cyRef.current.fit();

  return (
    <div className="relative w-full h-[580px] rounded-2xl overflow-hidden glass-panel border border-white/10 shadow-2xl">
      
      {/* Zoom Controls */}
      <div className="absolute top-4 right-4 z-10 flex flex-col space-y-2 bg-black/70 p-1.5 rounded-xl border border-white/10 backdrop-blur-md">
        <button
          onClick={handleZoomIn}
          className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold text-sm cursor-pointer transition"
          title="Zoom In"
        >
          +
        </button>
        <button
          onClick={handleZoomOut}
          className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold text-sm cursor-pointer transition"
          title="Zoom Out"
        >
          −
        </button>
        <button
          onClick={handleFit}
          className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-cyan-300 text-xs font-mono font-bold cursor-pointer transition"
          title="Fit Graph"
        >
          Fit
        </button>
      </div>

      {/* Legend */}
      <div className="absolute bottom-4 left-4 z-10 flex items-center space-x-3 bg-black/70 px-3 py-2 rounded-xl border border-white/10 backdrop-blur-md text-[11px] font-mono text-gray-300">
        <span className="flex items-center space-x-1.5">
          <span className="w-3 h-3 rounded-full bg-rose-500"></span>
          <span>Claim Node</span>
        </span>
        <span className="flex items-center space-x-1.5">
          <span className="w-3 h-3 rounded-full bg-violet-500"></span>
          <span>Source / Influencer</span>
        </span>
        <span className="flex items-center space-x-1.5">
          <span className="w-3 h-3 rounded-full bg-cyan-500"></span>
          <span>Platform</span>
        </span>
      </div>

      {/* Cytoscape Canvas */}
      <div ref={containerRef} className="w-full h-full bg-[#080b12]" />
    </div>
  );
};

export default CytoscapeGraph;
