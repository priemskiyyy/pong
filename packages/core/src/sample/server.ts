import * as account from "src/sample/account.notifications";
import * as chat from "src/sample/chat.notifications";
import * as orders from "src/sample/orders.notifications";
import { pong } from "src/sample/pong";

export const served = pong.serve({ chat, orders, account });
export const { notify, worker, respond } = served;
