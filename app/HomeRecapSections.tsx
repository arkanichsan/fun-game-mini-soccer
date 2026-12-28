{documentation?.is_active && documentation.archive_url && <section className="home-section round-home-documentation" data-reveal="section">
      <div className="round-documentation-banner" style={documentation.background_image_url ? { backgroundImage: `linear-gradient(90deg, rgba(8,48,35,.96) 0%, rgba(8,48,35,.82) 48%, rgba(8,48,35,.24) 100%), url("${documentation.background_image_url}")` } : undefined}>
        <div className="round-documentation-copy">
          <span className="round-documentation-kicker"><AppIcon name="archive" size={15}/> ARCHIVE</span>
          <h2>Event Documentation</h2>
          <p>A collection of photos and videos from every ROUND event.</p>
          <a className="round-documentation-cta" href={documentation.archive_url} target="_blank" rel="noopener noreferrer">VIEW DOCUMENTATION <AppIcon name="arrow-right" size={18}/></a>
        </div>
        <span className="round-documentation-watermark" aria-hidden="true"><AppIcon name="camera" size={108}/></span>
      </div>
    </section>}