/**
 * 跨组件动画句柄安全取消工具（统一吞掉已结束/已销毁节点的 cancel 异常并返回 null）。
 */
export function cancelMsAnim(anim: UniAnimation | null | undefined): null {
	if (anim != null) {
		try {
			anim.cancel()
		} catch (_e) {}
	}
	return null
}
