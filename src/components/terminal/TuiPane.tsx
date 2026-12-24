import { useId, type ReactNode, type ComponentProps } from "react";
import styles from "./pane.module.css";

type Props = Omit<ComponentProps<"section">, "title"> & {
  title: string;
  number?: string;
  page?: boolean;
  focused?: boolean;
  left?: ReactNode;
  right?: ReactNode;
  footer?: ReactNode;
  bodyTabIndex?: number;
  bodyRef?: React.Ref<HTMLDivElement>;
};

export function TuiPane({
  title,
  number,
  page,
  focused,
  left,
  right,
  footer,
  children,
  className = "",
  bodyRef,
  bodyTabIndex,
  ...props
}: Props) {
  const id = useId();
  const Heading = page ? "h1" : "h2";
  return (
    <section aria-labelledby={id} className={`tui-pane ${className}`} data-focused={focused} {...props}>
      <div className="tui-pane-top">
        <Heading className="tui-pane-title" id={id} title={title} tabIndex={-1}>
          {number && (
            <span aria-hidden="true" className="tui-pane-sup">
              {number}
            </span>
          )}
          {title}
        </Heading>
        {left && (
          <div className={styles.left} data-print="hide">
            {left}
          </div>
        )}
        <span className="tui-pane-rule" />
        {right && (
          <>
            <div className="tui-pane-ctrl">{right}</div>
            <span className={styles.end} data-print="hide" />
          </>
        )}
      </div>
      <div className="tui-pane-body" ref={bodyRef} tabIndex={bodyTabIndex}>
        {children}
      </div>
      {footer && (
        <div className={styles.footer} data-print="hide">
          {footer}
        </div>
      )}
    </section>
  );
}
