// The public tour can be visited without downloading the design engine.
if (location.pathname === '/') {
  import('./tour/mount.tsx')
} else {
  import('./main.tsx')
}
