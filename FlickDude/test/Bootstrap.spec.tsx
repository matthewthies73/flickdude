import * as React from 'react';
import {Text} from 'react-native';
import {act, render} from '@testing-library/react-native';
import * as kepler from '@amazon-devices/react-native-kepler';

import Bootstrap from '../src/bootstrap/Bootstrap';

const {__hideSplashScreen: hideSplashScreen, usePreventHideSplashScreen} =
  kepler as unknown as {
    __hideSplashScreen: jest.Mock;
    usePreventHideSplashScreen: jest.Mock;
  };

describe('Bootstrap', () => {
  beforeEach(() => jest.clearAllMocks());

  it('holds the splash until prepare resolves, then renders children and hides it', async () => {
    let finish!: () => void;
    const prepare = () => new Promise<void>(resolve => (finish = resolve));

    const screen = render(
      <Bootstrap prepare={prepare}>
        <Text>ready</Text>
      </Bootstrap>,
    );

    expect(usePreventHideSplashScreen).toHaveBeenCalled();
    expect(screen.queryByText('ready')).toBeNull();
    expect(hideSplashScreen).not.toHaveBeenCalled();

    await act(async () => finish());

    expect(screen.getByText('ready')).toBeTruthy();
    expect(hideSplashScreen).toHaveBeenCalledTimes(1);
  });

  it('still hides the splash if prepare fails', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    const screen = render(
      <Bootstrap prepare={() => Promise.reject(new Error('boom'))}>
        <Text>ready</Text>
      </Bootstrap>,
    );

    await act(async () => {});

    expect(screen.getByText('ready')).toBeTruthy();
    expect(hideSplashScreen).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });
});
