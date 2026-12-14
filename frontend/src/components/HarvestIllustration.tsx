export function HarvestIllustration({ className = '' }: { className?: string }) {
  return <svg className={className} viewBox="0 0 240 220" fill="none" aria-hidden="true">
    <g stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M120 200C112 153 104 92 126 20M120 200C143 153 172 123 207 92M120 200C89 159 63 147 24 143" />
      {[0, 1, 2, 3].map(i => <g key={i} transform={`translate(${117-i*2} ${45+i*26}) rotate(${-10+i*4})`}><path d="M0 0C-27-4-34-24-25-27C-13-31-2-10 0 0Z" fill="var(--story-sage)"/><path d="M1 11C28 4 36-13 27-17C15-21 3 1 1 11Z" fill="var(--story-sage)"/></g>)}
      <path d="M159 147C142 129 150 111 158 117C168 124 165 135 159 147ZM176 127C174 102 191 92 194 102C198 114 184 125 176 127ZM176 128C199 126 214 139 206 145C196 151 184 137 176 128ZM146 169C165 156 185 163 179 172C173 183 156 175 146 169Z" fill="var(--story-peach)"/>
      <path d="M71 166C74 140 61 127 54 136C48 145 62 160 71 166ZM52 154C47 132 30 129 28 138C26 147 41 151 52 154ZM71 166C51 157 38 166 44 174C50 181 65 174 71 166Z" fill="var(--story-yellow)"/>
      <path d="M204 40V58M195 49H213M33 69V81M27 75H39"/><circle cx="195" cy="180" r="5"/><circle cx="61" cy="33" r="3"/>
    </g>
  </svg>;
}
