"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, App, Button, Input, Modal, Select, Space, Typography } from "antd";
import { ReloadOutlined } from "@ant-design/icons";
import RowActionsMenu from "@/components/ui/RowActionsMenu";
import { PACK_NAME_MAX, packNameProblem, sameReports, type NamedPack, type PackReportKey } from "@/lib/domain/month-end-pack";
import { archiveNamedPackAction, saveNamedPackAction } from "./actions";

type Naming = { mode: "new" } | { mode: "rename"; pack: NamedPack };

/**
 * Which named pack the ticked reports come from, and the ways to name the
 * ticked reports, rename a pack, change its reports or remove it (3.0.49).
 * Choosing a pack ticks its reports; ticking another box makes the choice the
 * person's own until they save it to the pack or as a new one.
 */
export default function NamedPackPicker({
  packs,
  packId,
  chosen,
  canManage,
  error,
  onPick,
}: {
  packs: NamedPack[];
  packId: string | null;
  chosen: PackReportKey[];
  canManage: boolean;
  error: string | null;
  onPick: (pack: NamedPack | null) => void;
}) {
  const router = useRouter();
  const { message, modal } = App.useApp();
  const [naming, setNaming] = useState<Naming | null>(null);
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const pack = packs.find((p) => p.id === packId) ?? null;
  const changed = pack !== null && !sameReports(pack.reports, chosen);

  function openNaming(next: Naming) {
    setNaming(next);
    setName(next.mode === "rename" ? next.pack.name : "");
    setNameError(null);
  }

  async function submitName() {
    if (!naming) return;
    const others = packs.filter((p) => naming.mode === "new" || p.id !== naming.pack.id).map((p) => p.name);
    const problem = packNameProblem(name, others);
    if (problem) {
      setNameError(problem);
      return;
    }
    setSaving(true);
    const result = await saveNamedPackAction({
      id: naming.mode === "rename" ? naming.pack.id : null,
      name,
      reports: naming.mode === "rename" ? naming.pack.reports : chosen,
    });
    setSaving(false);
    if (!result.ok || !result.data) {
      setNameError(result.error ?? "The pack could not be saved.");
      return;
    }
    message.success(naming.mode === "rename" ? `Pack renamed "${name.trim()}"` : `Pack "${name.trim()}" saved`);
    onPick({ id: result.data.id, name: name.trim(), reports: naming.mode === "rename" ? naming.pack.reports : chosen });
    setNaming(null);
    router.refresh();
  }

  async function updateReports() {
    if (!pack) return;
    setSaving(true);
    const result = await saveNamedPackAction({ id: pack.id, name: pack.name, reports: chosen });
    setSaving(false);
    if (!result.ok) {
      message.error(result.error ?? "The pack could not be saved.");
      return;
    }
    message.success(`Pack "${pack.name}" now holds ${chosen.length === 1 ? "this report" : `these ${chosen.length} reports`}`);
    onPick({ ...pack, reports: chosen });
    router.refresh();
  }

  function confirmRemove() {
    if (!pack) return;
    modal.confirm({
      title: `Remove the pack "${pack.name}"?`,
      content: "It is no longer offered here. Packs already issued under its name keep that name, and stay in Saved Reports.",
      okText: "Remove pack",
      okButtonProps: { danger: true },
      cancelText: "Cancel",
      autoFocusButton: "cancel",
      onOk: async () => {
        const result = await archiveNamedPackAction(pack.id);
        if (!result.ok) {
          message.error(result.error ?? "The pack could not be removed.");
          return;
        }
        message.success(`Pack "${pack.name}" removed`);
        onPick(null);
        router.refresh();
      },
    });
  }

  if (error) {
    return (
      <Alert
        type="error"
        showIcon
        role="alert"
        title="The named packs could not be read"
        description={error}
        action={
          <Button size="small" icon={<ReloadOutlined />} onClick={() => router.refresh()}>
            Retry
          </Button>
        }
      />
    );
  }

  return (
    <div>
      <label htmlFor="month-end-pack-named" style={{ display: "block" }}>
        <Typography.Text strong>Named pack</Typography.Text>
      </label>
      <Space wrap size="small" style={{ marginTop: 4 }}>
        <Select
          id="month-end-pack-named"
          style={{ width: 260 }}
          value={packId ?? ""}
          onChange={(value: string) => onPick(packs.find((p) => p.id === value) ?? null)}
          options={[
            { value: "", label: "None: the reports ticked below" },
            ...packs.map((p) => ({ value: p.id, label: p.name })),
          ]}
        />
        {canManage ? (
          <>
            {changed ? (
              <Button loading={saving} onClick={() => void updateReports()} aria-label={`Save the ticked reports to the pack "${pack!.name}"`}>
                Save to pack
              </Button>
            ) : null}
            <Button onClick={() => openNaming({ mode: "new" })} disabled={chosen.length === 0}>
              Save as a new pack
            </Button>
            {pack ? (
              <RowActionsMenu
                size="middle"
                label={`More actions for the pack "${pack.name}"`}
                items={[
                  { key: "rename", label: "Rename", onClick: () => openNaming({ mode: "rename", pack }) },
                  { key: "remove", label: "Remove pack", danger: true, onClick: confirmRemove },
                ]}
              />
            ) : null}
          </>
        ) : null}
      </Space>
      <div role="status">
        {changed ? (
          <Typography.Text type="warning" style={{ display: "block", marginTop: 4 }}>
            Changed from &ldquo;{pack!.name}&rdquo;. A pack issued now is listed as the reports chosen, not under its name.
          </Typography.Text>
        ) : packs.length === 0 ? (
          <Typography.Text type="secondary" style={{ display: "block", marginTop: 4 }}>
            {canManage
              ? "Name a set of reports you issue often, such as a board pack, to choose it again in one step."
              : "No named packs yet."}
          </Typography.Text>
        ) : null}
      </div>

      <Modal
        open={naming !== null}
        title={naming?.mode === "rename" ? `Rename "${naming.pack.name}"` : "Save the ticked reports as a pack"}
        okText={naming?.mode === "rename" ? "Rename" : "Save pack"}
        confirmLoading={saving}
        onOk={() => void submitName()}
        onCancel={() => setNaming(null)}
        destroyOnHidden
      >
        <label htmlFor="month-end-pack-name" style={{ display: "block", marginBottom: 4 }}>
          <Typography.Text strong>Name</Typography.Text> <Typography.Text type="danger">*</Typography.Text>
        </label>
        <Input
          id="month-end-pack-name"
          autoFocus
          maxLength={PACK_NAME_MAX}
          placeholder="Board pack"
          value={name}
          status={nameError ? "error" : undefined}
          aria-invalid={nameError ? true : undefined}
          aria-describedby={nameError ? "month-end-pack-name-error" : undefined}
          onChange={(event) => {
            setName(event.target.value);
            setNameError(null);
          }}
          onPressEnter={() => void submitName()}
        />
        {nameError ? (
          <Typography.Text id="month-end-pack-name-error" type="danger" role="alert" style={{ display: "block", marginTop: 4 }}>
            {nameError}
          </Typography.Text>
        ) : (
          <Typography.Text type="secondary" style={{ display: "block", marginTop: 4 }}>
            {naming?.mode === "rename"
              ? "Packs already issued keep the name they were issued under."
              : `${chosen.length === 1 ? "The report" : `The ${chosen.length} reports`} ticked now, in the order they print.`}
          </Typography.Text>
        )}
      </Modal>
    </div>
  );
}
