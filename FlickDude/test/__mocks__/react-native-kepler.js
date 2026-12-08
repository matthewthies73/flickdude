const React = require('react');
const {View} = require('react-native');

const hideSplashScreen = jest.fn();

module.exports = {
  TVFocusGuideView: React.forwardRef((props, ref) =>
    React.createElement(View, {...props, ref}),
  ),
  usePreventHideSplashScreen: jest.fn(),
  useHideSplashScreenCallback: () => hideSplashScreen,
  __hideSplashScreen: hideSplashScreen,
};
