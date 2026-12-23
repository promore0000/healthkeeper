import { registerRootComponent } from 'expo';

import App from './App';
import { registerWidget } from './src/widget';

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
// 앱이 꺼져 있어도 위젯을 그리고 물을 더할 수 있게 화면과 따로 등록한다
registerWidget();
