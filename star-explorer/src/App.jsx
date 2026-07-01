import { useState, useEffect } from 'react'
import { generateStars } from './utils/starGenerator'
import './App.css'

function App() {
  const [stars, setStars] = useState([])
  const [search, setSearch] = useState('')
  const [selectedGalaxy, setSelectedGalaxy] = useState('All')

  useEffect(() => {
    setStars(generateStars(500))
  }, [])

  const filteredStars = stars.filter(star => {
    const matchesSearch = star.name.toLowerCase().includes(search.toLowerCase()) ||
                          star.id.toLowerCase().includes(search.toLowerCase())
    const matchesGalaxy = selectedGalaxy === 'All' || star.galaxy === selectedGalaxy
    return matchesSearch && matchesGalaxy
  })

  const galaxies = ['All', ...new Set(stars.map(s => s.galaxy))]

  return (
    <div className="container">
      <header>
        <h1>Universal Star Explorer</h1>
        <p>Browsing {filteredStars.length} stars across the universe</p>
      </header>

      <div className="controls">
        <input
          type="text"
          placeholder="Search stars by name or ID..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select value={selectedGalaxy} onChange={(e) => setSelectedGalaxy(e.target.value)}>
          {galaxies.map(g => <option key={g} value={g}>{g}</option>)}
        </select>
      </div>

      <div className="star-grid">
        {filteredStars.map(star => (
          <div key={star.id} className="star-card">
            <h3>{star.name}</h3>
            <p><strong>ID:</strong> {star.id}</p>
            <p><strong>Galaxy:</strong> {star.galaxy}</p>
            <p><strong>Family:</strong> {star.family}</p>
            <p><strong>Magnitude:</strong> {star.magnitude}</p>
            <p><strong>Distance:</strong> {star.distance}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

export default App
