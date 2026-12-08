import Reactotron from 'reactotron-react-native';

Reactotron.configure({
  name: 'Flick Dude',
  host: '10.0.0.225', // Optional: Specify your host machine's IP if testing on a physical Fire TV ipconfig getifaddr en0    
})
  .useReactNative({
    networking: true, // Tracks fetch/XHR API requests
    errors: true,     // Tracks global JS errors with stack traces
    overlay: false,   // Disable mobile-specific screen overlays on TV
  })
  .connect();

export default Reactotron;