import {prepareTour} from './tour/startTour'
// The public tour can be visited without downloading the design engine.
if (location.pathname === '/') {
  import('./tour/mount.tsx')
  prepareTour()
} else {
  import('./main.tsx')
}
