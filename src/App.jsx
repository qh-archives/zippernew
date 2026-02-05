import React, { useRef, useState, useCallback, useEffect } from 'react'
import { Canvas, useThree, useLoader } from '@react-three/fiber'
import { useTexture, useGLTF } from '@react-three/drei'
import * as THREE from 'three'

// Single zipper tooth - baked-in highlight/shadow using basic materials
function ZipperTooth({ position, side, isOpen, index, openFactor = 0 }) {
  // Alternate teeth overlap in z - tighter overlap
  const zOffset = (index % 2 === 0) ? 0.012 : -0.012
  
  // Slight rotation as tooth opens - rotates outward
  const rotation = openFactor * side * 0.15
  
  return (
    <group 
      position={[position[0], position[1], position[2] + zOffset]}
      rotation={[0, 0, rotation]}
    >
      {/* Dark base/shadow layer */}
      <mesh>
        <boxGeometry args={[0.13, 0.055, 0.04]} />
        <meshBasicMaterial color="#404040" />
      </mesh>
      
      {/* Main face - mid silver */}
      <mesh position={[0, 0, 0.012]}>
        <boxGeometry args={[0.12, 0.048, 0.018]} />
        <meshBasicMaterial color="#8a8a8a" />
      </mesh>
      
      {/* Top bevel - bright highlight */}
      <mesh position={[0, 0.022, 0.016]}>
        <boxGeometry args={[0.115, 0.01, 0.012]} />
        <meshBasicMaterial color="#d8d8d8" />
      </mesh>
      
      {/* Bottom bevel - dark shadow */}
      <mesh position={[0, -0.022, 0.016]}>
        <boxGeometry args={[0.115, 0.01, 0.012]} />
        <meshBasicMaterial color="#2a2a2a" />
      </mesh>
      
      {/* Right bevel - highlight */}
      <mesh position={[0.055, 0, 0.016]}>
        <boxGeometry args={[0.01, 0.044, 0.012]} />
        <meshBasicMaterial color="#c0c0c0" />
      </mesh>
      
      {/* Left bevel - shadow */}
      <mesh position={[-0.055, 0, 0.016]}>
        <boxGeometry args={[0.01, 0.044, 0.012]} />
        <meshBasicMaterial color="#3a3a3a" />
      </mesh>
      
      {/* Center highlight reflection */}
      <mesh position={[0.015, 0.005, 0.022]}>
        <boxGeometry args={[0.05, 0.025, 0.004]} />
        <meshBasicMaterial color="#b8b8b8" />
      </mesh>
    </group>
  )
}

// Helper function to calculate curved V-shape opening - used by all components
function getVShapeOffset(y, zipPosition, maxOpen = 4.0) {
  // Zipper head position
  const pullY = 5 - zipPosition * 10
  
  // Distance above the zipper head
  const distFromPull = y - pullY
  
  // Only open above the zipper head
  if (distFromPull <= 0) return 0
  
  // Normalize distance (0 to 1 over the open area)
  const normalizedDist = Math.min(1, distFromPull / 8)
  
  // Curved opening - flaring out
  // Opens slowly near the head, then flares outward dramatically
  const curved = Math.pow(normalizedDist, 1.8)
  
  // Apply curve to get the opening amount
  const openAmount = curved * maxOpen
  
  return openAmount
}

// Zipper teeth row - V-shape opening matching fabric edge
function ZipperTeeth({ side, zipPosition }) {
  const toothCount = 85
  const teeth = []
  
  for (let i = 0; i < toothCount; i++) {
    const t = i / toothCount
    // Offset teeth vertically so they interlock
    const yOffset = (side > 0) ? 0 : 0.04
    const y = 4.85 - t * 9.7 + yOffset
    
    // Get V-shape opening amount
    const openAmount = getVShapeOffset(y, zipPosition)
    
    // Teeth positioned along the V edge
    const x = side * (0.04 + openAmount)
    
    const isOpen = openAmount > 0.05
    const openFactor = Math.min(1, openAmount / 1.5)
    
    teeth.push(
      <ZipperTooth
        key={i}
        position={[x, y, 0.02]}
        side={side}
        isOpen={isOpen}
        index={i}
        openFactor={openFactor}
      />
    )
  }
  
  return <group>{teeth}</group>
}

// Stitch line - follows V-shape edge with rotation
function StitchLine({ side, zipPosition }) {
  const stitches = []
  const stitchCount = 60
  
  for (let i = 0; i < stitchCount; i++) {
    const t = i / stitchCount
    const y = 4.7 - t * 9.4
    
    // Use same V-shape calculation
    const openAmount = getVShapeOffset(y, zipPosition)
    
    // Calculate angle by getting slope
    const yStep = 0.2
    const openAmountAbove = getVShapeOffset(y + yStep, zipPosition)
    const openAmountBelow = getVShapeOffset(y - yStep, zipPosition)
    const slope = (openAmountAbove - openAmountBelow) / (yStep * 2)
    
    // Rotate opposite direction
    const angle = -Math.atan(slope) * side
    
    // Stitches positioned on fabric, slightly outside teeth
    const x = side * (0.28 + openAmount)
    
    stitches.push(
      <mesh key={i} position={[x, y, 0.015]} rotation={[0, 0, angle]}>
        <boxGeometry args={[0.018, 0.085, 0.006]} />
        <meshStandardMaterial 
          color="#d4a017"
          roughness={0.6}
          metalness={0.05}
        />
      </mesh>
    )
  }
  
  return <group>{stitches}</group>
}

// Zipper tape edge - dark navy blue (not black)
function ZipperTape({ side, zipPosition }) {
  const vertices = []
  const indices = []
  const segments = 50
  
  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const y = 5 - t * 10
    
    // Use same V-shape calculation
    const openAmount = getVShapeOffset(y, zipPosition)
    
    // Inner edge (teeth side)
    const innerX = side * (0.12 + openAmount)
    // Outer edge - wider tape
    const outerX = side * (0.24 + openAmount)
    
    vertices.push(innerX, y, 0.005)
    vertices.push(outerX, y, 0.005)
  }
  
  for (let i = 0; i < segments; i++) {
    const base = i * 2
    if (side > 0) {
      indices.push(base, base + 1, base + 2)
      indices.push(base + 1, base + 3, base + 2)
    } else {
      indices.push(base, base + 2, base + 1)
      indices.push(base + 1, base + 2, base + 3)
    }
  }
  
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  
  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial 
        color="#1a1a2e"
        side={THREE.DoubleSide}
        roughness={0.85}
        metalness={0.05}
      />
    </mesh>
  )
}

// Fabric panel (denim) with real texture
function FabricPanel({ side, zipPosition }) {
  const texture = useTexture('/denim.png')
  
  // Configure texture
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(2, 3)
  
  const vertices = []
  const uvs = []
  const indices = []
  const segments = 50
  
  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const y = 5 - t * 10
    
    // Use same V-shape calculation
    const openAmount = getVShapeOffset(y, zipPosition)
    
    // Inner edge (near zipper) - aligned with tape
    const innerX = side * (0.24 + openAmount)
    // Outer edge
    const outerX = side * 5
    
    vertices.push(innerX, y, 0)
    vertices.push(outerX, y, 0)
    
    uvs.push(0, t * 2)
    uvs.push(1.5, t * 2)
  }
  
  for (let i = 0; i < segments; i++) {
    const base = i * 2
    if (side > 0) {
      indices.push(base, base + 1, base + 2)
      indices.push(base + 1, base + 3, base + 2)
    } else {
      indices.push(base, base + 2, base + 1)
      indices.push(base + 1, base + 2, base + 3)
    }
  }
  
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  
  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial 
        map={texture}
        side={THREE.DoubleSide}
        roughness={0.95}
        metalness={0.05}
      />
    </mesh>
  )
}

// Zipper pull/slider - Using GLB model
function ZipperPull({ position, onDrag, isDragging, setIsDragging }) {
  const { gl } = useThree()
  const groupRef = useRef()
  
  // Load the GLB model
  const { scene } = useGLTF('/zipper.glb')
  
  const handlePointerDown = useCallback((e) => {
    e.stopPropagation()
    setIsDragging(true)
    gl.domElement.style.cursor = 'grabbing'
  }, [gl, setIsDragging])
  
  return (
    <group position={position} ref={groupRef}>
      {/* Invisible hitbox for clicking */}
      <mesh onPointerDown={handlePointerDown} visible={false}>
        <boxGeometry args={[0.6, 1.2, 0.3]} />
        <meshBasicMaterial transparent opacity={0} />
      </mesh>
      
      {/* GLB Model */}
      <primitive 
        object={scene.clone()} 
        scale={[0.35, 0.35, 0.35]}
        rotation={[-Math.PI / 2, 1.6, 0]}
        position={[0, 0, 0.3]}
        onPointerDown={handlePointerDown}
      />
    </group>
  )
}

// Preload the GLB model
useGLTF.preload('/zipper.glb')

// Content behind the zipper - valentine image revealed through V-shape opening
function BackgroundContent({ zipPosition }) {
  // Load valentine image
  const valentineTexture = useTexture('/valentine.png')
  
  return (
    <group>
      {/* White background - furthest back */}
      <mesh position={[0, 0, -0.5]}>
        <planeGeometry args={[15, 15]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      
      {/* Valentine image - small, on the white background */}
      <mesh position={[0, 0.5, -0.4]}>
        <planeGeometry args={[2.5, 3]} />
        <meshBasicMaterial map={valentineTexture} />
      </mesh>
      
      {/* Navy cover that opens with V-shape - left side */}
      <NavyCover side={-1} zipPosition={zipPosition} />
      {/* Navy cover that opens with V-shape - right side */}
      <NavyCover side={1} zipPosition={zipPosition} />
    </group>
  )
}

// Navy cover that follows the V-shape opening
function NavyCover({ side, zipPosition }) {
  const vertices = []
  const indices = []
  const segments = 50
  
  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const y = 5 - t * 10
    
    const openAmount = getVShapeOffset(y, zipPosition)
    
    // Inner edge follows V-shape (where it opens)
    const innerX = side * (0.04 + openAmount)
    // Outer edge extends far out to cover everything
    const outerX = side * 8
    
    vertices.push(innerX, y, -0.15)
    vertices.push(outerX, y, -0.15)
  }
  
  for (let i = 0; i < segments; i++) {
    const base = i * 2
    if (side > 0) {
      indices.push(base, base + 1, base + 2)
      indices.push(base + 1, base + 3, base + 2)
    } else {
      indices.push(base, base + 2, base + 1)
      indices.push(base + 1, base + 2, base + 3)
    }
  }
  
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setIndex(indices)
  
  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial color="#0f1525" side={THREE.DoubleSide} />
    </mesh>
  )
}

// Main zipper component
function Zipper({ zipPosition, setZipPosition, isDragging, setIsDragging }) {
  // Calculate pull position
  const pullY = 5 - zipPosition * 10
  
  return (
    <group>
      <BackgroundContent zipPosition={zipPosition} />
      
      {/* Left fabric panel */}
      <FabricPanel side={-1} zipPosition={zipPosition} />
      
      {/* Right fabric panel */}
      <FabricPanel side={1} zipPosition={zipPosition} />
      
      {/* Left zipper tape */}
      <ZipperTape side={-1} zipPosition={zipPosition} />
      
      {/* Right zipper tape */}
      <ZipperTape side={1} zipPosition={zipPosition} />
      
      {/* Left zipper teeth */}
      <ZipperTeeth side={-1} zipPosition={zipPosition} />
      
      {/* Right zipper teeth */}
      <ZipperTeeth side={1} zipPosition={zipPosition} />
      
      {/* Left stitch line */}
      <StitchLine side={-1} zipPosition={zipPosition} />
      
      {/* Right stitch line */}
      <StitchLine side={1} zipPosition={zipPosition} />
      
      {/* Zipper pull - positioned in front */}
      <ZipperPull 
        position={[0, pullY, 0.2]} 
        onDrag={setZipPosition}
        isDragging={isDragging}
        setIsDragging={setIsDragging}
      />
    </group>
  )
}


// Main App
export default function App() {
  // Start with zipper more closed (near top)
  const [zipPosition, setZipPosition] = useState(0.35)
  const [isDragging, setIsDragging] = useState(false)
  
  // Handle mouse/touch move at window level for smooth dragging
  const handleMove = useCallback((clientY) => {
    if (!isDragging) return
    const y = clientY / window.innerHeight
    const zipPos = Math.max(0.05, Math.min(0.95, y))
    setZipPosition(zipPos)
  }, [isDragging])
  
  const handleMouseMove = useCallback((e) => {
    handleMove(e.clientY)
  }, [handleMove])
  
  const handleTouchMove = useCallback((e) => {
    if (e.touches[0]) {
      handleMove(e.touches[0].clientY)
    }
  }, [handleMove])
  
  const handleUp = useCallback(() => {
    setIsDragging(false)
  }, [])
  
  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove)
      window.addEventListener('mouseup', handleUp)
      window.addEventListener('touchmove', handleTouchMove, { passive: false })
      window.addEventListener('touchend', handleUp)
    }
    
    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', handleUp)
      window.removeEventListener('touchmove', handleTouchMove)
      window.removeEventListener('touchend', handleUp)
    }
  }, [isDragging, handleMouseMove, handleTouchMove, handleUp])
  
  return (
    <div style={{ 
      width: '100%', 
      height: '100%', 
      position: 'relative', 
      background: '#0f1525',
      overflow: 'hidden',
      cursor: isDragging ? 'grabbing' : 'default'
    }}>
      <Canvas
        camera={{ position: [0, 0, 8], fov: 50 }}
        style={{ touchAction: 'none' }}
        dpr={[1, 2]}
        shadows
      >
        <ambientLight intensity={0.7} />
        {/* Main front light */}
        <directionalLight 
          position={[2, 0, 5]} 
          intensity={1.0} 
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
        />
        {/* Top light for upper teeth */}
        <directionalLight position={[2, 5, 4]} intensity={0.8} />
        {/* Bottom light for lower teeth */}
        <directionalLight position={[2, -5, 4]} intensity={0.8} />
        {/* Fill light from left */}
        <directionalLight position={[-3, 0, 3]} intensity={0.4} />
        {/* Vertical strip lights */}
        <pointLight position={[0, 4, 2]} intensity={0.5} />
        <pointLight position={[0, 0, 2]} intensity={0.5} />
        <pointLight position={[0, -4, 2]} intensity={0.5} />
        
        <Zipper 
          zipPosition={zipPosition} 
          setZipPosition={setZipPosition}
          isDragging={isDragging}
          setIsDragging={setIsDragging}
        />
      </Canvas>
    </div>
  )
}
