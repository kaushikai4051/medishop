import { useAuthStore } from '../../store/authStore';

beforeEach(() => {
  useAuthStore.setState({ accessToken: null, user: null, isAuthenticated: false });
});

describe('authStore', () => {
  it('initial state is cleared', () => {
    const { accessToken, user, isAuthenticated } = useAuthStore.getState();
    expect(accessToken).toBeNull();
    expect(user).toBeNull();
    expect(isAuthenticated).toBe(false);
  });

  it('setAuth sets token, user, and isAuthenticated=true', () => {
    const mockUser = { id: 1, name: 'Admin', role: 'admin' };
    useAuthStore.getState().setAuth('tok123', mockUser);

    const state = useAuthStore.getState();
    expect(state.accessToken).toBe('tok123');
    expect(state.user).toEqual(mockUser);
    expect(state.isAuthenticated).toBe(true);
  });

  it('clearAuth resets to initial state', () => {
    useAuthStore.getState().setAuth('tok', { id: 1 });
    useAuthStore.getState().clearAuth();

    const state = useAuthStore.getState();
    expect(state.accessToken).toBeNull();
    expect(state.user).toBeNull();
    expect(state.isAuthenticated).toBe(false);
  });
});
